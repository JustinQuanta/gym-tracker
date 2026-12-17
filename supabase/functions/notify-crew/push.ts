import * as webpush from "jsr:@negrel/webpush@0.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";

export const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

export async function appSecret(name: string): Promise<string> {
  const { data, error } = await admin.rpc("get_app_secret", { secret_name: name });
  if (error || !data) throw new Error(`secret ${name} missing`);
  return data as string;
}

let server: webpush.ApplicationServer | null = null;
async function getServer() {
  if (server) return server;
  const vapidKeys = await webpush.importVapidKeys(JSON.parse(await appSecret("vapid_keys")));
  server = await webpush.ApplicationServer.new({ contactInformation: "mailto:noreply@ironpair.app", vapidKeys });
  return server;
}

export interface Msg { title: string; body: string; url?: string; tag?: string }

/** Push to every device of the given users. Removes subscriptions the push service says are gone. */
export async function pushToUsers(userIds: string[], msg: Msg): Promise<number> {
  if (!userIds.length) return 0;
  const { data: subs } = await admin.from("push_subscriptions").select("*").in("user_id", userIds);
  const s = await getServer();
  let sent = 0;
  await Promise.all((subs ?? []).map(async (sub) => {
    try {
      await s.subscribe({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } })
        .pushTextMessage(JSON.stringify(msg), { ttl: 6 * 3600 });
      sent++;
    } catch (e) {
      if (e instanceof webpush.PushMessageError && e.isGone()) {
        await admin.from("push_subscriptions").delete().eq("id", sub.id);
      } else {
        console.error("push failed", sub.endpoint.slice(0, 60), e instanceof webpush.PushMessageError ? await e.response.text() : e);
      }
    }
  }));
  return sent;
}
