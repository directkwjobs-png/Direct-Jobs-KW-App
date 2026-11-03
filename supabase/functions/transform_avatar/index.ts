// supabase/functions/transform_avatar/index.ts
//
// Automatically transforms a user-uploaded portrait/selfie into a sector-appropriate
// professional headshot using OpenAI API, strictly preserving facial identity and likeness.
// The generated AI copy is saved as a thumbnail ('ai_avatar') for card feeds.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/**
 * Dynamically synthesizes a high-end attire and scene prompt based on the
 * applicant's sector, profession, and bio. Handles any dynamically added new sector.
 */
async function generateDynamicScenePrompt(
  apiKey: string,
  sectorName: string,
  professionTitle: string,
  bio: string
): Promise<string> {
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an expert corporate portrait director and fashion stylist.
Your job is to generate a concise 1-2 sentence description of the appropriate professional attire and workplace background for a headshot portrait, tailored precisely to the candidate's sector, profession, and bio.
Rules:
- Describe professional, clean clothing fitting the exact job (e.g. high-vis vest & hard hat/work shirt for construction; white coat or scrubs for healthcare; business suit for corporate/law/finance; modern tech attire for IT; chef uniform for culinary).
- Describe a modern, softly-blurred, well-lit professional work environment background.
- Focus ONLY on clothing, background, and lighting. Do NOT mention or alter facial features.
- Output ONLY the 1-2 descriptive sentences, nothing else.`,
          },
          {
            role: "user",
            content: `Sector: ${sectorName || "General Professional"}
Profession: ${professionTitle || "Professional"}
Bio: ${bio || "N/A"}`,
          },
        ],
        temperature: 0.3,
        max_tokens: 150,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content?.trim();
      if (content && content.length > 20) {
        return content;
      }
    }
  } catch (err) {
    console.error("[transform_avatar] dynamic prompt generation error:", err);
  }

  // Robust fallback if chat completion fails
  return `A high-end professional headshot portrait wearing tailored executive attire, set against a softly blurred modern office interior with soft, balanced studio lighting.`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return json({ ok: false, error: "Missing Supabase configuration" }, 500);
    }

    if (!OPENAI_API_KEY) {
      console.warn("[transform_avatar] Missing OPENAI_API_KEY secret");
      return json({ ok: false, error: "missing_openai_key" }, 400);
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    let body: any;
    try {
      body = await req.json();
    } catch {
      return json({ ok: false, error: "Invalid JSON" }, 400);
    }

    const { applicationId, photoStoragePath, storageBucket = "applications" } = body || {};

    if (!applicationId || !photoStoragePath) {
      return json({ ok: false, error: "applicationId and photoStoragePath are required" }, 400);
    }

    console.log("[transform_avatar] Starting transformation for application:", applicationId);

    // 1. Fetch application details (Sector, Profession, Bio) to create dynamic scene
    const { data: app, error: appErr } = await admin
      .from("app_applications")
      .select(`
        id,
        applicant_user_id,
        full_name,
        sector_code,
        profession_other_title,
        ad_title,
        bio,
        profession:app_professions(id, name_ar, name_en),
        sector:app_sectors(code, name_ar, name_en)
      `)
      .eq("id", applicationId)
      .maybeSingle();

    if (appErr || !app) {
      console.error("[transform_avatar] Application not found:", appErr);
      return json({ ok: false, error: "Application not found" }, 404);
    }

    const sectorName =
      (Array.isArray(app.sector) ? app.sector[0]?.name_en || app.sector[0]?.name_ar : app.sector?.name_en || app.sector?.name_ar) ||
      app.sector_code ||
      "General Professional";

    const prof = Array.isArray(app.profession) ? app.profession[0] : app.profession;
    const professionTitle = prof?.name_en || prof?.name_ar || app.profession_other_title || app.ad_title || "Professional";
    const bioText = (app.bio || "").trim();

    // 2. Synthesize dynamic attire & scene prompt tailored to sector and bio
    const dynamicScene = await generateDynamicScenePrompt(OPENAI_API_KEY, sectorName, professionTitle, bioText);

    const strictIdentityPrompt = `${dynamicScene} STRICT IDENTITY REQUIREMENT: Preserve the exact face, facial features, eyes, nose, mouth, skin tone, gender, age, ethnicity, and distinctive identity of the person in the source image with 100% precision. Do NOT alter their facial structure, expression, or turn them into someone else. Modify ONLY the clothing to professional work attire and replace the background with the described setting.`;

    console.log("[transform_avatar] Generated Dynamic Prompt:", strictIdentityPrompt);

    // 3. Download the user's source photo from Supabase Storage
    const { data: sourceBlob, error: dlErr } = await admin.storage
      .from(storageBucket)
      .download(photoStoragePath);

    if (dlErr || !sourceBlob) {
      console.error("[transform_avatar] Failed to download source photo:", dlErr);
      return json({ ok: false, error: "Failed to download source image" }, 500);
    }

    const sourceBuffer = await sourceBlob.arrayBuffer();

    // 4. Send to OpenAI Images API
    const formData = new FormData();
    formData.append(
      "image",
      new File([sourceBuffer], "user_photo.png", { type: sourceBlob.type || "image/png" })
    );
    formData.append("prompt", strictIdentityPrompt);
    formData.append("n", "1");
    formData.append("size", "1024x1024");
    // Try gpt-image-2.5-sunburst if available, or fall back to dall-e-2
    formData.append("model", "gpt-image-2.5-sunburst");

    let openAiRes = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: formData,
    });

    // Fallback to dall-e-2 model if the new model name is not yet active on account
    if (!openAiRes.ok) {
      console.warn("[transform_avatar] Primary model attempt returned:", openAiRes.status, "Retrying with dall-e-2...");
      const fallbackFormData = new FormData();
      fallbackFormData.append(
        "image",
        new File([sourceBuffer], "user_photo.png", { type: sourceBlob.type || "image/png" })
      );
      fallbackFormData.append("prompt", strictIdentityPrompt);
      fallbackFormData.append("n", "1");
      fallbackFormData.append("size", "1024x1024");
      fallbackFormData.append("model", "dall-e-2");

      openAiRes = await fetch("https://api.openai.com/v1/images/edits", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: fallbackFormData,
      });
    }

    if (!openAiRes.ok) {
      const errText = await openAiRes.text();
      console.error("[transform_avatar] OpenAI Image Edit error:", openAiRes.status, errText);
      return json({ ok: false, error: "OpenAI Image Edit failed", details: errText }, 502);
    }

    const openAiData = await openAiRes.json();
    const resultUrl = openAiData.data?.[0]?.url;

    if (!resultUrl) {
      console.error("[transform_avatar] No image URL in OpenAI response:", openAiData);
      return json({ ok: false, error: "No image URL returned" }, 502);
    }

    // 5. Download the transformed image from OpenAI
    const transformedImgRes = await fetch(resultUrl);
    if (!transformedImgRes.ok) {
      return json({ ok: false, error: "Failed to fetch generated image from OpenAI" }, 502);
    }

    const transformedBuffer = await transformedImgRes.arrayBuffer();

    // 6. Save the AI-transformed thumbnail to Supabase Storage
    const ext = "png";
    const aiStoragePath = `${app.applicant_user_id}/${app.id}/photo/ai_avatar_${Date.now()}.${ext}`;

    const { error: uploadErr } = await admin.storage
      .from(storageBucket)
      .upload(aiStoragePath, transformedBuffer, {
        contentType: "image/png",
        upsert: true,
      });

    if (uploadErr) {
      console.error("[transform_avatar] Failed to upload AI thumbnail to storage:", uploadErr);
      return json({ ok: false, error: "Failed to store AI thumbnail" }, 500);
    }

    // 7. Insert or update record in app_application_attachments with kind = 'ai_avatar'
    // First, remove any older ai_avatar for this application to avoid duplicates
    await admin
      .from("app_application_attachments")
      .delete()
      .eq("application_id", app.id)
      .eq("kind", "ai_avatar");

    const { error: insErr } = await admin.from("app_application_attachments").insert({
      application_id: app.id,
      kind: "ai_avatar",
      storage_bucket: storageBucket,
      storage_path: aiStoragePath,
      original_name: "ai_professional_thumbnail.png",
      mime_type: "image/png",
      size_bytes: transformedBuffer.byteLength,
    });

    if (insErr) {
      console.error("[transform_avatar] Failed to insert ai_avatar attachment row:", insErr);
      return json({ ok: false, error: "Failed to record attachment in database" }, 500);
    }

    console.log("[transform_avatar] Successfully created AI professional thumbnail:", aiStoragePath);

    return json({
      ok: true,
      applicationId: app.id,
      aiStoragePath,
      promptUsed: strictIdentityPrompt,
    });
  } catch (err) {
    console.error("[transform_avatar] Unhandled exception:", err);
    return json({ ok: false, error: "Internal server error" }, 500);
  }
});
