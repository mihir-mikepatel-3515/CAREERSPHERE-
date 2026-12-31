// Public employer job boards for the isolated local index. Explicit configuration wins.
const localBoards = {
  greenhouse: "razorpay:Razorpay,postman:Postman,meesho:Meesho,phonepe:PhonePe,groww:Groww,druva:Druva,pubmatic:PubMatic,stripe:Stripe,cloudflare:Cloudflare,databricks:Databricks,gitlab:GitLab,coinbase:Coinbase,twilio:Twilio,reddit:Reddit,airbnb:Airbnb,figma:Figma,dropbox:Dropbox,lyft:Lyft,pinterest:Pinterest,discord:Discord",
  lever: "zeta:Zeta,cred:CRED,netflix:Netflix,atlassian:Atlassian,spotify:Spotify,plaid:Plaid,zoox:Zoox,matchgroup:Match Group,highlevel:HighLevel,wealthsimple:Wealthsimple",
  ashby: "openai:OpenAI,notion:Notion,linear:Linear,ramp:Ramp,deel:Deel,vercel:Vercel,posthog:PostHog,deepgram:Deepgram,perplexity:Perplexity,elevenlabs:ElevenLabs",
};

export function configuredEmployerBoards(source) {
  const local = process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54321";
  return (process.env[source.toUpperCase()+"_BOARDS"] ?? (local ? localBoards[source] : "")).split(",")
    .map(pair=>pair.split(":").map(item=>item.trim()))
    .filter(([board,company])=>/^[a-z0-9_-]{1,70}$/i.test(board) && company && company.length<=150)
    .slice(0,20);
}
