/**
 * Supabase Client Adapter & Storage Uploader
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});

  let clientInstance = null;
  let activeConfigKey = "";

  function getClient() {
    const cfg = STPB.Config.loadSupabaseConfig();
    if (cfg.mode !== "supabase" || !cfg.url || !cfg.anonKey) {
      clientInstance = null;
      activeConfigKey = "";
      return null;
    }
    if (!global.supabase || typeof global.supabase.createClient !== "function") {
      return null;
    }
    const key = cfg.url + "::" + cfg.anonKey;
    if (!clientInstance || activeConfigKey !== key) {
      clientInstance = global.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
        },
      });
      activeConfigKey = key;
    }
    return clientInstance;
  }

  function isLiveMode() {
    return !!getClient();
  }

  async function testConnection(url, anonKey) {
    if (!global.supabase || typeof global.supabase.createClient !== "function") {
      return {
        ok: false,
        message: "Supabase JS SDK is not loaded (check internet connection for CDN script).",
      };
    }
    try {
      const cleanUrl = STPB.Config.normalizeSupabaseUrl ? STPB.Config.normalizeSupabaseUrl(url) : url.trim();
      const testClient = global.supabase.createClient(cleanUrl, anonKey.trim());
      const { error } = await testClient.from("products").select("id", { count: "exact", head: true });
      if (error && error.code !== "PGRST116") {
        return {
          ok: false,
          message: error.message || "Connected to project, but schema check failed. Did you run supabase/schema.sql?",
          code: error.code,
        };
      }
      return { ok: true, message: "Connected to Supabase & verified products table!" };
    } catch (err) {
      return { ok: false, message: err.message || "Connection error." };
    }
  }

  function dataUrlToBlob(dataUrl) {
    const parts = dataUrl.split(",");
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const binary = atob(parts[1]);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  }

  async function uploadProductImage(dataUrlOrPath, skuHint) {
    if (!dataUrlOrPath) return { image_url: "", image_path: "" };
    if (!dataUrlOrPath.startsWith("data:")) {
      return { image_url: dataUrlOrPath, image_path: dataUrlOrPath };
    }
    const client = getClient();
    const cfg = STPB.Config.loadSupabaseConfig();
    if (!client) {
      return { image_url: dataUrlOrPath, image_path: "" };
    }
    try {
      const blob = dataUrlToBlob(dataUrlOrPath);
      const ext = blob.type.includes("png") ? "png" : "jpg";
      const safeSku = (skuHint || "product").replace(/[^a-zA-Z0-9_-]/g, "_").toLowerCase();
      const filePath = `${STPB.Config.ORG_ID}/${safeSku}-${Date.now()}.${ext}`;
      const { error } = await client.storage
        .from(cfg.storageBucket)
        .upload(filePath, blob, { upsert: true, contentType: blob.type });
      if (error) throw error;
      const { data } = client.storage.from(cfg.storageBucket).getPublicUrl(filePath);
      return {
        image_url: data.publicUrl,
        image_path: filePath,
      };
    } catch (err) {
      console.warn("Supabase storage upload failed, falling back to inline image:", err);
      return { image_url: dataUrlOrPath, image_path: "" };
    }
  }

  STPB.Supabase = {
    getClient,
    isLiveMode,
    testConnection,
    uploadProductImage,
  };
})(window);
