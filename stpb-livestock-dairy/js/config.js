/**
 * S.T.P.B Livestock & Dairy Farm — Runtime & Supabase Configuration
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});

  const DEFAULT_SUPABASE_URL = "https://uxiamngkauoqxcbavijf.supabase.co";
  const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_kiiEHqPqEOFfRNbpJ3fVYQ_Iu9ihRks";
  const STORAGE_CFG_KEY = "stpb_supabase_config_v1";

  function normalizeSupabaseUrl(raw) {
    return (raw || "")
      .trim()
      .replace(/\/(rest|auth|storage|realtime)\/v1.*$/i, "")
      .replace(/\/+$/, "");
  }

  function loadSupabaseConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_CFG_KEY) || "{}");
      const url = normalizeSupabaseUrl(saved.url || DEFAULT_SUPABASE_URL);
      const anonKey = (saved.anonKey || DEFAULT_SUPABASE_ANON_KEY || "").trim();
      const hasDefaultCreds = !!(normalizeSupabaseUrl(DEFAULT_SUPABASE_URL) && DEFAULT_SUPABASE_ANON_KEY.trim());
      const resolvedMode =
        saved.mode === "local"
          ? "local"
          : (saved.mode === "supabase" || hasDefaultCreds) && url && anonKey
            ? "supabase"
            : "local";
      return {
        url,
        anonKey,
        storageBucket: saved.storageBucket || "product-images",
        mode: resolvedMode,
      };
    } catch {
      const cleanDefaultUrl = normalizeSupabaseUrl(DEFAULT_SUPABASE_URL);
      const hasDefaults = !!(cleanDefaultUrl && DEFAULT_SUPABASE_ANON_KEY.trim());
      return {
        url: cleanDefaultUrl,
        anonKey: DEFAULT_SUPABASE_ANON_KEY,
        storageBucket: "product-images",
        mode: hasDefaults ? "supabase" : "local",
      };
    }
  }

  function saveSupabaseConfig(cfg) {
    const cleanUrl = normalizeSupabaseUrl(cfg.url);
    const clean = {
      url: cleanUrl,
      anonKey: (cfg.anonKey || "").trim(),
      storageBucket: (cfg.storageBucket || "product-images").trim() || "product-images",
      mode: cfg.mode === "supabase" && cleanUrl && cfg.anonKey ? "supabase" : "local",
    };
    localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(clean));
    return clean;
  }

  STPB.Config = {
    ORG_ID: "11111111-1111-4111-8111-111111111111",
    ORG_SLUG: "stpb-livestock-dairy",
    ORG_NAME: "S.T.P.B Livestock & Dairy Farm",
    ADMIN_PROFILE: {
      id: "22222222-2222-4222-8222-222222222222",
      organization_id: "11111111-1111-4111-8111-111111111111",
      full_name: "Janna P. Pa-iman",
      short_name: "Janna",
      role: "Organization Admin",
      email: "janna.paiman@stpb-farm.ph",
      phone: "+63 917 555 0148",
      password: "StpbAdmin@2026",
      avatar_url: "assets/images/janna-paiman.jpg",
      status: "active",
    },
    CURRENCY_SYMBOL: "₱",
    CURRENCY_CODE: "PHP",
    normalizeSupabaseUrl,
    loadSupabaseConfig,
    saveSupabaseConfig,
  };
})(window);
