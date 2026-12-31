import type { SupabaseClient, User } from "@supabase/supabase-js";

export async function findOwnerUser(supabase: SupabaseClient, email: string): Promise<User | null> {
  const wanted = email.trim().toLowerCase();
  for (let page = 1; page <= 20; page += 1) {
    const users = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (users.error) throw users.error;
    const owner = users.data.users.find((user) => user.email?.toLowerCase() === wanted);
    if (owner) return owner;
    if (users.data.users.length < 200) return null;
  }
  return null;
}
