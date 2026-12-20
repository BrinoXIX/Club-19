if (
  process.env.VERCEL &&
  (!process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_KEY)
)
  throw Error("Set Supabase configuration before deploying CLUB 19");
export default { devIndicators: false };
