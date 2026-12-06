/* Configuración pública de Supabase.
   La clave "publishable" está diseñada para vivir en el cliente.
   La seguridad real la dan las políticas RLS de la base de datos. */
window.TF_CONFIG = {
    supabaseUrl: "https://avjmbfekhxizwdznwcjr.supabase.co",
    supabaseKey: "sb_publishable_F5IDP7BsLwCSLVa_pxbJwQ_rSu2jKwp"
};

window.sb = window.supabase.createClient(
    window.TF_CONFIG.supabaseUrl,
    window.TF_CONFIG.supabaseKey,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            flowType: "implicit"
        }
    }
);
