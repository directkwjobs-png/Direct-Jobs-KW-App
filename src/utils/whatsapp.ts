import { Linking } from "react-native";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface BuildWhatsAppMessageParams {
  applicantName?: string | null;
  jobTitle?: string | null;
  companyName?: string | null;
}

export interface BuildWhatsAppUrlParams extends BuildWhatsAppMessageParams {
  phone: string;
}

/**
 * Builds the bilingual (English & Arabic) WhatsApp initial contact message.
 */
export function buildApplicationWhatsAppMessage(params: BuildWhatsAppMessageParams): string {
  const applicantName = params.applicantName?.trim() || "Applicant";
  const jobTitle = params.jobTitle?.trim() || "Job Position";
  const companyName = params.companyName?.trim() || "Direct Jobs";

  return `Hello ${applicantName}, 

I am contacting you regarding your job application for the position of *${jobTitle}*, which I found on the *Direct Jobs* app. 

I would like to discuss your profile and schedule a brief interview. Moving forward, this WhatsApp thread will serve as our primary destination for all further communication, screening, and interview updates. 

Looking forward to your reply.
${companyName}.

مرحباً ${applicantName}،

أتواصل معك بخصوص طلب التوظيف الخاص بك لوظيفة *${jobTitle}*، والذي عثرت عليه عبر تطبيق *Direct Jobs *.

أود مناقشة ملفك الشخصي وتحديد موعد للمقابلة الشخصية. للمضي قدماً، ستكون محادثة الواتساب هذه هي وجهتنا الرئيسية  لجميع المراسلات، وتفاصيل المقابلات، والتحديثات القادمة بيننا.


في انتظار ردك،
${companyName}`;
}

/**
 * Constructs the wa.me URL with encoded pre-filled text.
 */
export function buildApplicationWhatsAppUrl(params: BuildWhatsAppUrlParams): string {
  const digits = params.phone.replace(/[^\d+]/g, "");
  if (!digits) return "";
  const normalized = digits.startsWith("+") ? digits.replace("+", "") : `965${digits}`;
  const text = buildApplicationWhatsAppMessage(params);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

/**
 * Opens WhatsApp with the pre-filled message.
 */
export function openApplicationWhatsApp(params: BuildWhatsAppUrlParams): void {
  const url = buildApplicationWhatsAppUrl(params);
  if (!url) return;
  Linking.openURL(url).catch((err) => console.log("[whatsapp] open error:", err));
}

/**
 * Fetches the logged-in employer's company display name or user full name from Supabase.
 */
export async function fetchEmployerCompanyName(supabaseClient: SupabaseClient): Promise<string> {
  try {
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) return "Direct Jobs";

    const { data: member } = await supabaseClient
      .from("app_company_members")
      .select("company_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (member?.company_id) {
      const { data: company } = await supabaseClient
        .from("app_companies")
        .select("name, display_name")
        .eq("id", member.company_id)
        .maybeSingle();

      if (company) {
        return company.display_name || company.name || "Direct Jobs";
      }
    }

    const { data: profile } = await supabaseClient
      .from("app_profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.full_name) {
      return profile.full_name;
    }

    return user.email || "Direct Jobs";
  } catch (err) {
    console.log("Error fetching employer company name:", err);
    return "Direct Jobs";
  }
}
