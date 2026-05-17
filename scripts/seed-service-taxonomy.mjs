import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");
const taxonomyPath = path.join(repoRoot, "categories_db.json");

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing required env vars: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function readTaxonomy() {
  const raw = await fs.readFile(taxonomyPath, "utf8");
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed?.roots) || !Array.isArray(parsed?.parents) || !Array.isArray(parsed?.children)) {
    throw new Error("categories_db.json must contain roots, parents, children arrays");
  }
  return parsed;
}

async function run() {
  const taxonomy = await readTaxonomy();
  console.log("[taxonomy] loaded", {
    roots: taxonomy.roots.length,
    parents: taxonomy.parents.length,
    children: taxonomy.children.length,
  });

  // 1) Full annihilation of existing service ads + taxonomy, as requested.
  {
    const { error } = await supabase.from("app_service_images").delete().not("id", "is", null);
    if (error) throw error;
  }
  {
    const { error } = await supabase.from("app_services").delete().not("id", "is", null);
    if (error) throw error;
  }
  {
    const { error } = await supabase.from("app_service_child_categories").delete().not("id", "is", null);
    if (error) throw error;
  }
  {
    const { error } = await supabase.from("app_service_subcategories").delete().not("id", "is", null);
    if (error) throw error;
  }
  {
    const { error } = await supabase.from("app_service_categories").delete().not("id", "is", null);
    if (error) throw error;
  }

  // 2) Insert roots (Industry Vertical)
  const rootRows = taxonomy.roots.map((root) => ({
    slug: root.slug,
    name_ar: root.name_ar,
    name_en: root.name_en ?? null,
    icon: root.icon ?? null,
    sort_order: Number(root.sort_order ?? 0),
    is_active: !!root.is_active,
  }));
  const { data: insertedRoots, error: rootsErr } = await supabase
    .from("app_service_categories")
    .insert(rootRows)
    .select("id, slug");
  if (rootsErr) throw rootsErr;
  const rootIdBySlug = new Map((insertedRoots || []).map((r) => [r.slug, r.id]));

  // 3) Insert parents (Service Discipline)
  const parentRows = taxonomy.parents.map((parent) => {
    const categoryId = rootIdBySlug.get(parent.root_slug);
    if (!categoryId) {
      throw new Error(`Missing root slug for parent: ${parent.slug} -> ${parent.root_slug}`);
    }
    return {
      category_id: categoryId,
      slug: parent.slug,
      name_ar: parent.name_ar,
      name_en: parent.name_en ?? null,
      sort_order: Number(parent.sort_order ?? 0),
      is_active: !!parent.is_active,
    };
  });
  const { data: insertedParents, error: parentsErr } = await supabase
    .from("app_service_subcategories")
    .insert(parentRows)
    .select("id, slug");
  if (parentsErr) throw parentsErr;
  const parentIdBySlug = new Map((insertedParents || []).map((p) => [p.slug, p.id]));

  // 4) Insert children (Actionable Service)
  const childRows = taxonomy.children.map((child) => {
    const subcategoryId = parentIdBySlug.get(child.parent_slug);
    if (!subcategoryId) {
      throw new Error(`Missing parent slug for child: ${child.slug} -> ${child.parent_slug}`);
    }
    return {
      subcategory_id: subcategoryId,
      slug: child.slug,
      name_ar: child.name_ar,
      name_en: child.name_en ?? null,
      sort_order: Number(child.sort_order ?? 0),
      is_active: !!child.is_active,
    };
  });
  const { error: childrenErr } = await supabase.from("app_service_child_categories").insert(childRows);
  if (childrenErr) throw childrenErr;

  console.log("[taxonomy] seeded successfully");
}

run().catch((error) => {
  console.error("[taxonomy] failed", error);
  process.exit(1);
});
