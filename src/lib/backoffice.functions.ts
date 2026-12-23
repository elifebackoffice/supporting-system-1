import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { normalizeStaffPerformance, type StaffPerformanceSummary } from "./staff-performance";
import { resolveStaffJobPreferences } from "./staff-category-utils";
import {
  adminCreateSchema,
  adminPromoteStaffSchema, // <--- Add this line
  adminUpdateSchema,
  firstSuperAdminSchema,
  mobileLoginSchema,
  normalizeAdminPermissions,
  staffCreateSchema,
  staffStatusSchema,
  staffEditSchema,
  staffPasswordResetSchema,
  adminResetStaffPasswordSchema,
  deleteStaffSchema,
  staffSkillInputSchema,
  staffSkillDeleteSchema,
  staffRankUpdateSchema,
  staffFullDetailsSchema,
  staffPublicRegisterSchema,
  type AdminPermission,
  type AppRole,
} from "./backoffice.schemas";


type UserSupabase = SupabaseClient<Database>;

export type BackOfficeAccess = {
  userId: string;
  fullName: string;
  mobileNumber: string | null;
  role: AppRole;
  permissions: AdminPermission[];
};

async function assertSuperAdmin(supabase: UserSupabase, userId: string) {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "super_admin",
  });
  if (error || !data) throw new Error("Only the Super Admin can perform this action.");
}

async function assertStaffManager(supabase: UserSupabase, userId: string) {
  const { data: isSuperAdmin, error: roleError } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "super_admin",
  });
  if (!roleError && isSuperAdmin) return;

  const { data: canManageStaff, error: permissionError } = await supabase.rpc("has_permission", {
    _user_id: userId,
    _permission: "staff:manage",
  });
  if (permissionError || !canManageStaff) {
    throw new Error("You do not have permission to manage staff.");
  }
}

export const resetStaffPasswordWithDob = createServerFn({ method: "POST" })
  .inputValidator((input) => staffPasswordResetSchema.parse(input))
  .handler(async ({ data }) => {
    const invalidVerification = new Error("Mobile number or date of birth is incorrect.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Verify profile with matching mobile, date of birth, and active status
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("user_id, is_active, date_of_birth")
      .eq("mobile_number", data.mobile_number)
      .eq("date_of_birth", data.date_of_birth)
      .maybeSingle();

    if (profileError || !profile?.is_active) {
      throw invalidVerification;
    }

    // 2. Ensure user has staff role
    const { data: roleData, error: roleError } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", profile.user_id)
      .eq("role", "staff")
      .maybeSingle();

    if (roleError || !roleData) {
      throw new Error("This account is not registered as active staff.");
    }

    // 3. Update the password in Supabase Auth
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(profile.user_id, {
      password: data.new_password,
    });

    if (updateError) {
      throw new Error("Could not reset password. Please try again.");
    }

    return { ok: true };
  });

export const listPublicJobCategories = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("job_categories")
    .select("id, name, description")
    .eq("is_active", true)
    .order("name");

  if (error) {
    throw new Error(error.message || "Failed to fetch categories.");
  }

  return (data || []).map((cat: { id: string; name: string; description: string | null }) => ({
    id: cat.id,
    label: cat.description ? `${cat.name} (${cat.description})` : cat.name,
  }));
});

// Edit Staff Member (used by /admin/staff)
export const updateStaffMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => staffEditSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: panchayath }, { data: ward }, { data: validCategories }] = await Promise.all([
      context.supabase
        .from("panchayaths")
        .select("id")
        .eq("id", data.panchayath_id)
        .eq("is_active", true)
        .maybeSingle(),
      context.supabase
        .from("wards")
        .select("id, panchayath_id")
        .eq("id", data.ward_id)
        .eq("is_active", true)
        .maybeSingle(),
      context.supabase
        .from("job_categories")
        .select("id")
        .in("id", data.category_ids)
        .eq("is_active", true),
    ]);

    if (!panchayath || !ward || ward.panchayath_id !== panchayath.id) {
      throw new Error("Choose an active panchayath and its ward.");
    }
    if (!validCategories || validCategories.length !== data.category_ids.length) {
      throw new Error("One or more selected job categories are invalid or inactive.");
    }

    const primaryCategoryId = data.job_category_id ?? data.category_ids[0];
    if (!primaryCategoryId) throw new Error("Choose at least one job category.");

    c    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({
        full_name: data.full_name,
        ...(data.date_of_birth !== undefined ? { date_of_birth: data.date_of_birth } : {}),
      })
      .eq("user_id", data.user_id);

    if (profileError) throw new Error("Could not update staff profile.");

    const { error: staffError } = await supabaseAdmin
      .from("staff_members")
      .update({
        panchayath_id: data.panchayath_id,
        ward_id: data.ward_id,
        job_category_id: primaryCategoryId,
      })
      .eq("user_id", data.user_id);
    if (staffError) throw new Error("Could not update staff assignment.");

        // Sync department assignments
    await supabaseAdmin
      .from("staff_departments")
      .delete()
      .eq("user_id", data.user_id);

    if (data.department_ids && data.department_ids.length > 0) {
      const deptRows = data.department_ids.map((deptId) => ({
        user_id: data.user_id,
        department_id: deptId,
      }));
      const { error: deptInsertError } = await (supabaseAdmin as any)
        .from("staff_departments")
        .insert(deptRows);
      if (deptInsertError) throw new Error("Could not update staff departments.");
    }


    // Sync multi-category assignments in staff_job_categories
    await supabaseAdmin
      .from("staff_job_categories")
      .delete()
      .eq("user_id", data.user_id);

    const { error: categoryInsertError } = await supabaseAdmin
      .from("staff_job_categories")
      .insert(data.category_ids.map((id) => ({ user_id: data.user_id, category_id: id })));
    if (categoryInsertError) throw new Error("Could not update staff job categories.");

    return { ok: true };
  });


// Public Panchayaths List (used by /staff/login registration tab)
export const listPublicLocations = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: panchayaths }, { data: wards }] = await Promise.all([
    supabaseAdmin
      .from("panchayaths")
      .select("id, name, district, ward_count")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabaseAdmin
      .from("wards")
      .select("id, panchayath_id, ward_number")
      .eq("is_active", true)
      .order("ward_number", { ascending: true }),
  ]);

  return {
    panchayaths: panchayaths ?? [],
    wards: wards ?? [],
  };
});


export const getStaffProfileDetails = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Fetch user auth metadata
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.getUserById(
      context.userId,
    );
    if (authError || !authData.user) {
      throw new Error("Could not load user account details.");
    }

    const meta = (authData.user.user_metadata || {}) as Record<string, any>;

    // 2. Fetch staff member record with location, primary category, and all assigned categories
    const [staffMemberRes, profileRes, staffCategoriesRes, allJobCategoriesRes] = await Promise.all([
      supabaseAdmin
        .from("staff_members")
        .select(`
          user_id,
          is_active,
          rank,
          ward_number,
          created_at,
          panchayaths (
            id,
            name,
            district
          ),
          job_categories (
            id,
            name
          )
        `)
        .eq("user_id", context.userId)
        .maybeSingle(),
      supabaseAdmin
        .from("profiles")
        .select("full_name, mobile_number, date_of_birth")
        .eq("user_id", context.userId)
        .maybeSingle(),
      supabaseAdmin
        .from("staff_job_categories")
        .select("category_id, job_categories ( id, name )")
        .eq("user_id", context.userId),
      supabaseAdmin
        .from("job_categories")
        .select("id, name"),
    ]);

    const staffMember = staffMemberRes.data;
    const profile = profileRes.data;
    const staffCategories = staffCategoriesRes.data ?? [];
    const allJobCategories = allJobCategoriesRes.data ?? [];

    // Category name lookup map by UUID
    const categoryNameById = new Map<string, string>(
      allJobCategories.map((c: { id: string; name: string }) => [c.id, c.name]),
    );

    // Fallback Malayalam / English names for legacy slug strings
    const LEGACY_SLUG_NAMES: Record<string, string> = {
      accounts: "അക്കൗണ്ട്സ് / Accounts",
      data_entry: "ഡാറ്റ എൻട്രി / Data Entry",
      tele_calling: "ടെലി കോളിംഗ് / Tele-Calling",
      product_promo: "ഉൽപ്പന്ന പ്രമോഷൻ / Product Promotion",
      customer_support: "കസ്റ്റമർ സപ്പോർട്ട് / Customer Support",
      complaints: "പരാതി കൈകാര്യം ചെയ്യൽ / Complaint Handling",
      online_office: "ഓൺലൈൻ ഓഫീസ് ജോലി / Online Office Work",
      social_media: "സോഷ്യൽ മീഡിയ പ്രമോഷൻ / Social Media Promotion",
      field_work: "ഫീൽഡ് വർക്ക് / Field Work",
    };

    // 1. First preference: load actual category names from staff_job_categories relation
    let resolvedCategoryNames: string[] = staffCategories
      .map((sc: any) => sc.job_categories?.name as string | undefined)
      .filter((name): name is string => Boolean(name));

    // 2. Second preference: if staff_job_categories has no records, resolve from metadata array
    if (resolvedCategoryNames.length === 0) {
      const rawPreferences = Array.isArray(meta["job_preferences"])
        ? (meta["job_preferences"] as string[])
        : [];

      resolvedCategoryNames = rawPreferences
        .map((item) => {
          // If item is a UUID matching job_categories table
          if (categoryNameById.has(item)) return categoryNameById.get(item)!;
          // If item is a legacy slug
          if (LEGACY_SLUG_NAMES[item]) return LEGACY_SLUG_NAMES[item];
          return item;
        })
        .filter(Boolean);
    }

    // 3. Third preference: if still empty, fall back to the primary category name
    const categoryData = staffMember?.job_categories as { id: string; name: string } | undefined;
    if (resolvedCategoryNames.length === 0 && categoryData?.name) {
      resolvedCategoryNames = [categoryData.name];
    }

    // Deduplicate category names
    const uniqueCategoryNames = Array.from(new Set(resolvedCategoryNames));

    const panchayathData = staffMember?.panchayaths as
      | { id: string; name: string; district: string }
      | undefined;

        return {
      avatar_url: (meta["avatar_url"] as string) || "",
      rank: staffMember?.rank ?? null,
      full_name: profile?.full_name || meta["full_name"] || "",
      mobile_number: profile?.mobile_number || "",
      email: authData.user.email || "",
      whatsapp_number: meta["whatsapp_number"] || "",
      date_of_birth: profile?.date_of_birth || "",
      marital_status: meta["marital_status"] || "",
      education: meta["education"] || "",
      full_address: meta["full_address"] || "",
      district: meta["district"] || panchayathData?.district || "",
      panchayath_name: panchayathData?.name || "",
      ward_number: staffMember?.ward_number ? String(staffMember.ward_number) : "",
      selected_categories: uniqueCategoryNames,
      primary_category: categoryData?.name || "",
      work_mode: meta["work_mode"] || "",
      available_device: meta["available_device"] || "",
      internet_facility: meta["internet_facility"] || "",
      daily_availability: meta["daily_availability"] || "",
      previous_experience: meta["previous_experience"] || "",
      payment_preference: meta["payment_preference"] || "",
      is_active: staffMember?.is_active ?? true,
      created_at: staffMember?.created_at || authData.user.created_at,
    };
 });

export const updateStaffOwnProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      avatar_url?: string;
      full_address: string;
      whatsapp_number: string;
      marital_status: string;
      education: string;
      work_mode: string;
      available_device: string;
      internet_facility: string;
      daily_availability: string;
      previous_experience: string;
      payment_preference: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.getUserById(
      context.userId,
    );
    if (authError || !authData.user) {
      throw new Error("Could not find user account.");
    }

    const currentMeta = (authData.user.user_metadata || {}) as Record<string, any>;

    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(context.userId, {
      user_metadata: {
        ...currentMeta,
        ...(data.avatar_url !== undefined ? { avatar_url: data.avatar_url } : {}),
        full_address: data.full_address,
        whatsapp_number: data.whatsapp_number,
        marital_status: data.marital_status,
        education: data.education,
        work_mode: data.work_mode,
        available_device: data.available_device,
        internet_facility: data.internet_facility,
        daily_availability: data.daily_availability,
        previous_experience: data.previous_experience,
        payment_preference: data.payment_preference,
      },
    });

    if (updateError) {
      throw new Error("Failed to update profile. Please try again.");
    }

    return { ok: true };
  });

export const registerStaffProfile = createServerFn({ method: "POST" })
  .inputValidator((input) => staffPublicRegisterSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Check duplicate mobile
    const { data: existingUser } = await supabaseAdmin
      .from("profiles")
      .select("user_id")
      .eq("mobile_number", data.mobile_number)
      .maybeSingle();

    if (existingUser) {
      throw new Error(
        "This mobile number is already registered. Please sign in or reset password.",
      );
    }

    // 2. Fetch or verify Panchayath and Ward
    const { data: panchayath } = await supabaseAdmin
      .from("panchayaths")
      .select("id")
      .eq("id", data.panchayath_id)
      .eq("is_active", true)
      .maybeSingle();

    if (!panchayath) {
      throw new Error("Selected panchayath was not found.");
    }

    // Find ward matching ward_number or fallback to first ward in panchayath
    const { data: ward } = await supabaseAdmin
      .from("wards")
      .select("id")
      .eq("panchayath_id", data.panchayath_id)
      .eq("ward_number", data.ward_number)
      .eq("is_active", true)
      .maybeSingle();

    let assignedWard = ward;
    if (!assignedWard) {
      const { data: fallbackWard, error: fallbackWardError } = await supabaseAdmin
        .from("wards")
        .select("id")
        .eq("panchayath_id", data.panchayath_id)
        .eq("is_active", true)
        .order("ward_number")
        .limit(1)
        .maybeSingle();

      if (fallbackWardError || !fallbackWard) {
        throw new Error("No active wards are available for this Panchayath.");
      }
      assignedWard = fallbackWard;
    }

    // Validate and resolve every selected category before creating the account.
    const { data: activeCategories, error: categoriesError } = await supabaseAdmin
      .from("job_categories")
      .select("id, name")
      .eq("is_active", true)
      .order("name");

    if (categoriesError || !activeCategories?.length) {
      throw new Error("No active job categories are available. Please contact an administrator.");
    }

    const { selected: selectedCategories, unmatched } = resolveStaffJobPreferences(
      data.job_preferences,
      activeCategories,
    );
    if (unmatched.length > 0) {
      throw new Error("One or more selected job categories are unavailable. Please refresh and try again.");
    }
    const [primaryCategory] = selectedCategories;
    if (!primaryCategory) throw new Error("Select at least one valid job category.");

    // 3. Create Auth user
    const { data: created, error: authError } = await supabaseAdmin.auth.admin.createUser({
      phone: `+91${data.mobile_number}`,
      password: data.password,
      phone_confirm: true,
      ...(data.email ? { email: data.email, email_confirm: true } : {}),
      user_metadata: {
        full_name: data.full_name,
        marital_status: data.marital_status,
        whatsapp_number: data.whatsapp_number,
        education: data.education,
        work_mode: data.work_mode,
        payment_preference: data.payment_preference,
        full_address: data.full_address,
        district: data.district,
        job_preferences: data.job_preferences,
        available_device: data.available_device,
        internet_facility: data.internet_facility,
        daily_availability: data.daily_availability,
        previous_experience: data.previous_experience,
      },
    });

    if (authError || !created.user) {
      throw new Error(authError?.message || "Failed to create account. Please try again.");
    }

    const userId = created.user.id;

    try {
      // Keep accounts inactive until an administrator approves them.
      const { error: profileError } = await supabaseAdmin
        .from("profiles")
        .update({
          full_name: data.full_name,
          mobile_number: data.mobile_number,
          date_of_birth: data.date_of_birth,
          is_active: false,
        })
        .eq("user_id", userId);
      if (profileError) throw new Error("Could not save the staff profile.");

      const { error: roleError } = await supabaseAdmin
        .from("user_roles")
        .insert({ user_id: userId, role: "staff" });
      if (roleError) throw new Error("Could not assign the staff account role.");

      const { error: staffError } = await supabaseAdmin.from("staff_members").insert({
        user_id: userId,
        panchayath_id: data.panchayath_id,
        ward_id: assignedWard.id,
        ward_number: data.ward_number,
        job_category_id: primaryCategory.id,
        is_active: false,
        approval_status: "pending",
      });
      if (staffError) throw new Error("Could not save the staff registration.");

      const { error: selectedCategoriesError } = await supabaseAdmin
        .from("staff_job_categories")
        .insert(selectedCategories.map((category) => ({ user_id: userId, category_id: category.id })));
      if (selectedCategoriesError) throw new Error("Could not save the selected job categories.");
    } catch (error) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw error;
    }

    return { ok: true, mobile_number: data.mobile_number };
  });

// Approve Pending Staff Member (used by /admin/staff)
export const approveStaffMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ user_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error: staffError } = await supabaseAdmin
      .from("staff_members")
      .update({ approval_status: "approved", is_active: true })
      .eq("user_id", data.user_id);
    if (staffError) throw new Error("Could not approve staff member: " + staffError.message);

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({ is_active: true })
      .eq("user_id", data.user_id);
    if (profileError) throw new Error("Could not activate staff profile: " + profileError.message);

    return { ok: true };
  });

// Admin Reset Password
export const adminResetStaffPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => adminResetStaffPasswordSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, {
      password: data.new_password,
    });
    if (error) throw new Error("Could not reset password: " + error.message);

    return { ok: true };
  });

// Delete Staff Member
export const deleteStaffMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => deleteStaffSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Guard: Prevent deletion if staff has claimed jobs
    const { count } = await supabaseAdmin
      .from("job_applications")
      .select("*", { count: "exact", head: true })
      .eq("staff_id", data.user_id);

    if (count && count > 0) {
      throw new Error(
        "Cannot delete a staff member with job applications or claims. Please deactivate them instead.",
      );
    }

    await supabaseAdmin.from("staff_job_categories").delete().eq("user_id", data.user_id);
    await supabaseAdmin.from("staff_members").delete().eq("user_id", data.user_id);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.user_id).eq("role", "staff");
    await supabaseAdmin.from("profiles").delete().eq("user_id", data.user_id);
    await supabaseAdmin.auth.admin.deleteUser(data.user_id);

    return { ok: true };
  });

export const getFirstAdminSetupStatus = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existingSuperAdmin, error } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("role", "super_admin")
      .limit(1)
      .maybeSingle();
    return { available: !error && !existingSuperAdmin };
  } catch {
    return { available: false };
  }
});

export const signInWithMobile = createServerFn({ method: "POST" })
  .inputValidator((input) => mobileLoginSchema.parse(input))
  .handler(async ({ data }) => {
    const invalidCredentials = new Error("Mobile number or password is incorrect.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { mobileLoginAuthEmail, matchesIndianMobile } = await import("./mobile-auth.server");

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("user_id, is_active")
      .eq("mobile_number", data.mobile_number)
      .maybeSingle();

    if (profileError || !profile) throw invalidCredentials;

    const { data: identity, error: identityError } = await supabaseAdmin.auth.admin.getUserById(
      profile.user_id,
    );
    const authUser = identity?.user;
    if (identityError || !authUser || !matchesIndianMobile(authUser.phone, data.mobile_number)) {
      throw invalidCredentials;
    }

    // Verify password via client sign-in
    let loginEmail = authUser.email;
    if (!loginEmail) {
      loginEmail = mobileLoginAuthEmail(data.mobile_number);
      const { error: emailError } = await supabaseAdmin.auth.admin.updateUserById(profile.user_id, {
        email: loginEmail,
        email_confirm: true,
      });
      if (emailError) throw invalidCredentials;
    } else if (!authUser.email_confirmed_at) {
      await supabaseAdmin.auth.admin.updateUserById(profile.user_id, {
        email_confirm: true,
      });
    }
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Mobile sign-in is not configured.");

    const authClient = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    const { data: sessionData, error: sessionError } = await authClient.auth.signInWithPassword({
      email: loginEmail,
      password: data.password,
    });
    if (sessionError || !sessionData.session) throw invalidCredentials;

    // Check staff approval status
    const { data: staffMember } = await supabaseAdmin
      .from("staff_members")
      .select("approval_status, is_active")
      .eq("user_id", profile.user_id)
      .maybeSingle();

    if (staffMember?.approval_status === "pending") {
      throw new Error(
        "നിങ്ങളുടെ രജിസ്ട്രേഷൻ അഡ്മിൻ പരിശോധനയിലാണ്. അനുമതി ലഭിച്ച ശേഷം ലോഗിൻ ചെയ്യുക. (Your registration is pending admin approval. You will be able to log in once verified by an administrator.)",
      );
    }

    if (!profile.is_active || (staffMember && !staffMember.is_active)) {
      throw new Error("Your account has been deactivated. Please contact an administrator.");
    }

    // Record login activity only after credentials and account status are verified.
    await supabaseAdmin.from("staff_login_activity").insert({
      staff_id: profile.user_id,
      signed_in_at: new Date().toISOString(),
    });

    return {
      access_token: sessionData.session.access_token,
      refresh_token: sessionData.session.refresh_token,
      user_id: profile.user_id,
    };
  });

export const createFirstSuperAdmin = createServerFn({ method: "POST" })
  .inputValidator((input) => firstSuperAdminSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const phone = `+91${data.mobile_number}`;
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      phone,
      phone_confirm: true,
      password: data.password,
      user_metadata: { full_name: data.full_name },
    });
    if (createError || !created.user) {
      const message = createError?.message.toLowerCase().includes("already")
        ? "That mobile number is already registered."
        : "Could not create the first administrator. Check the details and try again.";
      throw new Error(message);
    }

    const { data: claimed, error: claimError } = await supabaseAdmin.rpc(
      "claim_first_super_admin",
      { _user_id: created.user.id },
    );
    if (claimError || !claimed) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("First-time setup has already been completed. Sign in with your account.");
    }

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({ full_name: data.full_name, mobile_number: data.mobile_number })
      .eq("user_id", created.user.id);
    if (profileError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("Could not finish first-time setup. Please try again.");
    }

    return { ok: true };
  });

export const getCurrentUserAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BackOfficeAccess | null> => {
    const [profileResult, rolesResult, permissionsResult] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("full_name, mobile_number, is_active")
        .eq("user_id", context.userId)
        .maybeSingle(),
      context.supabase.from("user_roles").select("role").eq("user_id", context.userId),
      context.supabase.from("admin_permissions").select("permission").eq("user_id", context.userId),
    ]);

    if (profileResult.error || !profileResult.data?.is_active) return null;
    if (rolesResult.error) return null;

    const roles = rolesResult.data ?? [];
    const role: AppRole | undefined = roles.some((row) => row.role === "super_admin")
      ? "super_admin"
      : roles.some((row) => row.role === "admin")
        ? "admin"
        : roles.some((row) => row.role === "staff")
          ? "staff"
          : undefined;
    if (!role) return null;

    if (role === "staff") {
      const { data: staffMember, error: staffError } = await context.supabase
        .from("staff_members")
        .select("is_active")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (staffError || !staffMember?.is_active) return null;
    }

    const permissions =
      role === "admin"
        ? normalizeAdminPermissions((permissionsResult.data ?? []).map((row) => row.permission))
        : [];

    return {
      userId: context.userId,
      fullName: profileResult.data.full_name,
      mobileNumber: profileResult.data.mobile_number,
      role,
      permissions,
    };
  });

export const listAdminAccounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: roleRows, error: roleError } = await context.supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");
    if (roleError) throw new Error("Could not load administrators.");
    const userIds = (roleRows ?? []).map((row) => row.user_id);
    if (userIds.length === 0) return [];

    const [
      { data: profiles, error: profileError },
      { data: permissionRows, error: permissionError },
    ] = await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("user_id, full_name, mobile_number, is_active")
        .in("user_id", userIds),
      supabaseAdmin.from("admin_permissions").select("user_id, permission").in("user_id", userIds),
    ]);

    if (profileError || permissionError) {
      throw new Error("Could not load administrators.");
    }

    return (profiles ?? []).map((profile) => {
      const permissions = (permissionRows ?? [])
        .filter((item) => item.user_id === profile.user_id)
        .map((item) => item.permission);
      return {
        user_id: profile.user_id,
        full_name: profile.full_name,
        mobile_number: profile.mobile_number ?? "",
        is_active: profile.is_active,
        permissions: normalizeAdminPermissions(permissions),
      };
    });
  });

export const createAdminFromStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => adminPromoteStaffSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const permissions = normalizeAdminPermissions(data.permissions);

    // 1. Verify staff exists and is active
    const { data: staffMember, error: staffError } = await supabaseAdmin
      .from("staff_members")
      .select("user_id, is_active")
      .eq("user_id", data.user_id)
      .maybeSingle();

    if (staffError || !staffMember) {
      throw new Error("Selected staff member was not found.");
    }

    // 2. Prevent duplicate admin role
    const { data: existingRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user_id)
      .eq("role", "admin")
      .maybeSingle();

    if (existingRole) {
      throw new Error("This staff member is already an administrator.");
    }

    // 3. Assign admin role
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: data.user_id, role: "admin" });

    if (roleError) {
      throw new Error("Could not assign administrator role to this staff member.");
    }

    // 4. Assign permissions if any selected
    if (permissions.length) {
      const { error: permissionError } = await supabaseAdmin
        .from("admin_permissions")
        .insert(
          permissions.map((permission) => ({
            user_id: data.user_id,
            permission,
            granted_by: context.userId,
          })),
        );

      if (permissionError) {
        throw new Error("Could not assign administrator permissions.");
      }
    }

    return { ok: true };
  });


export const createAdminAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => adminCreateSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { mobileLoginAuthEmail } = await import("./mobile-auth.server");
    const permissions = normalizeAdminPermissions(data.permissions);
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      phone: `+91${data.mobile_number}`,
      phone_confirm: true,
      email: mobileLoginAuthEmail(data.mobile_number),
      email_confirm: true,
      password: data.password,
      user_metadata: { full_name: data.full_name },
    });
    if (createError || !created.user) {
      const message = createError?.message.toLowerCase().includes("already")
        ? "That mobile number is already registered."
        : "Could not create the administrator. Check the details and try again.";
      throw new Error(message);
    }

    const userId = created.user.id;
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({ full_name: data.full_name, mobile_number: data.mobile_number })
      .eq("user_id", userId);
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role: "admin" });
    const { error: permissionError } = permissions.length
      ? await supabaseAdmin.from("admin_permissions").insert(
          permissions.map((permission) => ({
            user_id: userId,
            permission,
            granted_by: context.userId,
          })),
        )
      : { error: null };

    if (profileError || roleError || permissionError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error("Could not finish administrator setup. Please try again.");
    }
    return { ok: true };
  });

export const updateAdminAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => adminUpdateSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: adminRole, error: adminRoleError } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("user_id", data.user_id)
      .eq("role", "admin")
      .maybeSingle();
    if (adminRoleError || !adminRole) throw new Error("Administrator not found.");

    const permissions = normalizeAdminPermissions(data.permissions);
    const { data: previousPermissions } = await supabaseAdmin
      .from("admin_permissions")
      .select("permission")
      .eq("user_id", data.user_id);
    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, {
      phone: `+91${data.mobile_number}`,
      phone_confirm: true,
    });
    if (authError) throw new Error("Could not update this administrator's mobile number.");

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({
        full_name: data.full_name,
        mobile_number: data.mobile_number,
        is_active: data.is_active,
      })
      .eq("user_id", data.user_id);
    if (profileError) throw new Error("Could not update this administrator.");

    const { error: deletePermissionsError } = await supabaseAdmin
      .from("admin_permissions")
      .delete()
      .eq("user_id", data.user_id);
    if (deletePermissionsError) throw new Error("Could not update permissions.");

    const { error: insertPermissionsError } = permissions.length
      ? await supabaseAdmin.from("admin_permissions").insert(
          permissions.map((permission) => ({
            user_id: data.user_id,
            permission,
            granted_by: context.userId,
          })),
        )
      : { error: null };
    if (insertPermissionsError) {
      const restore = previousPermissions ?? [];
      if (restore.length) {
        await supabaseAdmin.from("admin_permissions").insert(
          restore.map((item) => ({
            user_id: data.user_id,
            permission: item.permission,
            granted_by: context.userId,
          })),
        );
      }
      throw new Error("Could not update permissions.");
    }
    return { ok: true };
  });

export const createStaffAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => staffCreateSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: panchayath }, { data: ward }, { data: category }] = await Promise.all([
      context.supabase
        .from("panchayaths")
        .select("id")
        .eq("id", data.panchayath_id)
        .eq("is_active", true)
        .maybeSingle(),
      context.supabase
        .from("wards")
        .select("id, panchayath_id")
        .eq("id", data.ward_id)
        .eq("is_active", true)
        .maybeSingle(),
      context.supabase
        .from("job_categories")
        .select("id")
        .eq("id", data.job_category_id)
        .eq("is_active", true)
        .maybeSingle(),
    ]);
    if (!panchayath || !ward || ward.panchayath_id !== panchayath.id || !category) {
      throw new Error("Choose an active panchayath, its ward, and an active job category.");
    }

    const { data: duplicateProfile } = await supabaseAdmin
      .from("profiles")
      .select("user_id")
      .eq("mobile_number", data.mobile_number)
      .maybeSingle();
    if (duplicateProfile) throw new Error("That mobile number is already registered.");

    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      phone: `+91${data.mobile_number}`,
      password: data.password,
      phone_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (createError || !created.user) {
      const message = createError?.message.toLowerCase().includes("already")
        ? "That mobile number is already registered."
        : "Could not create the staff account. Check the details and try again.";
      throw new Error(message);
    }

   

    
    const userId = created.user.id;
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({
        full_name: data.full_name,
        mobile_number: data.mobile_number,
        date_of_birth: data.date_of_birth,
      })
      .eq("user_id", userId);
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role: "staff" });
    const { error: membershipError } = await supabaseAdmin.from("staff_members").insert({
      user_id: userId,
      panchayath_id: data.panchayath_id,
      ward_id: data.ward_id,
      job_category_id: data.job_category_id,
      created_by: context.userId,
    });

        if (profileError || roleError || membershipError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error(
        "Could not finish staff setup. Please check the selected ward and try again.",
      );
    }

       if (data.department_ids && data.department_ids.length > 0) {
      const deptRows = data.department_ids.map((deptId) => ({
        user_id: userId,
        department_id: deptId,
      }));
      const { error: deptError } = await (supabaseAdmin as any)
        .from("staff_departments")
        .insert(deptRows);
      if (deptError) {
        throw new Error("Staff account created, but assigned departments could not be saved.");
      }
    }

    return { ok: true };
  });

export const updateStaffStatus = createServerFn({ method: "POST" })

  .middleware([requireSupabaseAuth])
  .inputValidator((input) => staffStatusSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: staffRole, error: staffRoleError } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("user_id", data.user_id)
      .eq("role", "staff")
      .maybeSingle();
    if (staffRoleError || !staffRole) throw new Error("Staff member not found.");

    const { data: updatedStaff, error: staffError } = await supabaseAdmin
      .from("staff_members")
      .update({ is_active: data.is_active })
      .eq("user_id", data.user_id)
      .select("user_id")
      .maybeSingle();
    if (staffError || !updatedStaff) throw new Error("Could not update this staff member.");

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({ is_active: data.is_active })
      .eq("user_id", data.user_id);
    if (profileError) {
      await supabaseAdmin
        .from("staff_members")
        .update({ is_active: !data.is_active })
        .eq("user_id", data.user_id);
      throw new Error("Could not update this staff member.");
    }
    return { ok: true };
  });

export const getDashboardMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: isAdmin }, { data: isSuperAdmin }] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" }),
    ]);
    if (!isAdmin && !isSuperAdmin) {
      throw new Error("You do not have access to the admin dashboard.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [panchayaths, wards, categories, staff, admins] = await Promise.all([
      supabaseAdmin.from("panchayaths").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("wards").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("job_categories").select("id", { count: "exact", head: true }),
      supabaseAdmin
        .from("staff_members")
        .select("user_id", { count: "exact", head: true })
        .eq("is_active", true),
      supabaseAdmin
        .from("user_roles")
        .select("user_id", { count: "exact", head: true })
        .eq("role", "admin"),
    ]);
    if ([panchayaths, wards, categories, staff, admins].some((result) => result.error)) {
      throw new Error("Could not load dashboard totals.");
    }
    return {
      panchayaths: panchayaths.count ?? 0,
      wards: wards.count ?? 0,
      categories: categories.count ?? 0,
      activeStaff: staff.count ?? 0,
      admins: admins.count ?? 0,
    };
  });

export type StaffDirectoryMember = {
  user_id: string;
  full_name: string;
  mobile_number: string;
  date_of_birth: string | null;
  panchayath_id: string;
  ward_id: string;
  job_category_id: string;
  selected_categories: Array<{ id: string; name: string }>;
  selected_departments: Array<{ id: string; name: string }>;
  skills: string[];
  rank: string | null;
   performance: StaffPerformanceSummary;

  approval_status: string;
  is_active: boolean;
  created_at: string;
};


export type StaffFullDetails = {
  user_id: string;
  avatar_url: string;
  rank: string | null;
  full_name: string;
  mobile_number: string;
  email: string;
  whatsapp_number: string;
  date_of_birth: string | null;
  marital_status: string;
  education: string;
  full_address: string;
  district: string;
  panchayath_name: string;
  ward_number: string;
  skills: string[];
  selected_categories: string[];
  work_mode: string;
  available_device: string;
  internet_facility: string;
  daily_availability: string;
  previous_experience: string;
  payment_preference: string;
  approval_status: string;
  is_active: boolean;
  created_at: string;
};

export const listStaffDirectory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StaffDirectoryMember[]> => {
    const [{ data: isSuperAdmin }, { data: canViewStaff }] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" }),
      context.supabase.rpc("has_permission", {
        _user_id: context.userId,
        _permission: "staff:view",
      }),
    ]);
    if (!isSuperAdmin && !canViewStaff) {
      throw new Error("You do not have permission to view staff.");
    }

    const { data: members, error: memberError } = await context.supabase
      .from("staff_members")
            .select("user_id, panchayath_id, ward_id, job_category_id, is_active, approval_status, rank, created_at")

      .order("created_at", { ascending: false });
    if (memberError) throw new Error("Could not load the staff directory.");
    if (!members?.length) return [];

    const userIds = members.map((member) => member.user_id);
      const [
      { data: profiles, error: profileError },
      { data: performanceRows, error: performanceError },
      { data: staffCategories, error: staffCategoriesError },
      { data: allJobCategories, error: categoriesError },
      { data: staffSkills, error: staffSkillsError },
      { data: staffDepts, error: staffDeptsError },
      { data: allDepts, error: allDeptsError },
    ] = await Promise.all([
      context.supabase.from("profiles").select("user_id, full_name, mobile_number, date_of_birth").in("user_id", userIds),
      context.supabase.rpc("get_staff_performance", { _staff_ids: userIds }),
      context.supabase.from("staff_job_categories").select("user_id, category_id").in("user_id", userIds),
      context.supabase.from("job_categories").select("id, name"),
      context.supabase.from("staff_skills").select("user_id, skill_name").in("user_id", userIds),
      (context.supabase as any).from("staff_departments").select("user_id, department_id").in("user_id", userIds),
      (context.supabase as any).from("departments").select("id, name"),
    ]);

       const deptNameMap = new Map<string, string>(
      (allDepts ?? []).map((d: { id: string; name: string }) => [d.id, d.name]),
    );

    const deptsByUserId = new Map<string, Array<{ id: string; name: string }>>();
    for (const sd of staffDepts ?? []) {
      const list = deptsByUserId.get(sd.user_id) ?? [];
      const dName = deptNameMap.get(sd.department_id);
      if (dName) list.push({ id: sd.department_id, name: dName });
      deptsByUserId.set(sd.user_id, list);
    }

    if (profileError) throw new Error("Could not load staff profiles.");
    if (performanceError) throw new Error("Could not load staff performance.");
    if (staffCategoriesError || categoriesError || staffSkillsError) {
      throw new Error("Could not load selected staff job categories.");
    }

    const profileById = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
    const performanceByStaffId = new Map(
      (performanceRows ?? []).map((row) => [row.staff_id, row]),
    );

    const categoryNameMap = new Map((allJobCategories ?? []).map((c) => [c.id, c.name]));
    const categoriesByUserId = new Map<string, Array<{ id: string; name: string }>>();
    const skillsByUserId = new Map<string, string[]>();
    for (const sc of staffCategories ?? []) {
      const list = categoriesByUserId.get(sc.user_id) ?? [];
      const catName = categoryNameMap.get(sc.category_id);
      if (catName) {
        list.push({ id: sc.category_id, name: catName });
      }
      categoriesByUserId.set(sc.user_id, list);
    }

    for (const skill of staffSkills ?? []) {
      const skills = skillsByUserId.get(skill.user_id) ?? [];
      skills.push(skill.skill_name);
      skillsByUserId.set(skill.user_id, skills);
    }

       return members.map((member) => {
      const profile = profileById.get(member.user_id);
      return {
        ...member,
        approval_status: member.approval_status ?? "approved",
        skills: skillsByUserId.get(member.user_id) ?? [],
        selected_categories: categoriesByUserId.get(member.user_id) ?? [],
        selected_departments: deptsByUserId.get(member.user_id) ?? [],
        full_name: profile?.full_name ?? "Unnamed staff member",

        mobile_number: profile?.mobile_number ?? "",
        date_of_birth: profile?.date_of_birth ?? null,
        performance: normalizeStaffPerformance(
          performanceByStaffId.get(member.user_id) ?? null,
        ),
      };
    });
  });

export const listMyStaffSkills = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("staff_skills")
      .select("id, skill_name, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: true });
    if (error) throw new Error("Could not load your skills.");
    return data ?? [];
  });

export const addMyStaffSkill = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => staffSkillInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: skill, error } = await context.supabase
      .from("staff_skills")
      .insert({ user_id: context.userId, skill_name: data.skill_name })
      .select("id, skill_name, created_at")
      .single();
    if (error?.code === "23505") throw new Error("You have already added that skill.");
    if (error || !skill) throw new Error("Could not add that skill. Please try again.");
    return skill;
  });

export const removeMyStaffSkill = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => staffSkillDeleteSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: removed, error } = await context.supabase
      .from("staff_skills")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id")
      .maybeSingle();
    if (error || !removed) throw new Error("Could not remove that skill.");
    return { ok: true };
  });

export const updateStaffRank = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => staffRankUpdateSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { data: updated, error } = await context.supabase
      .from("staff_members")
      .update({ rank: data.rank })
      .eq("user_id", data.user_id)
      .select("user_id")
      .maybeSingle();
    if (error || !updated) throw new Error("Could not update this staff member's rank.");
    return { ok: true, rank: data.rank };
  });

export const getStaffFullDetailsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => staffFullDetailsSchema.parse(input))
  .handler(async ({ data, context }): Promise<StaffFullDetails> => {
    const [{ data: isSuperAdmin, error: roleError }, { data: canViewStaff, error: permissionError }] =
      await Promise.all([
        context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" }),
        context.supabase.rpc("has_permission", {
          _user_id: context.userId,
          _permission: "staff:view",
        }),
      ]);

    if (roleError || permissionError || (!isSuperAdmin && !canViewStaff)) {
      throw new Error("You do not have permission to view staff details.");
    }

    const { data: staffMember, error: staffError } = await context.supabase
      .from("staff_members")
      .select(
        "user_id, panchayath_id, ward_id, is_active, approval_status, rank, ward_number, created_at, panchayaths(name, district)",
      )
      .eq("user_id", data.user_id)
      .maybeSingle();

    if (staffError || !staffMember) {
      throw new Error("Could not find this staff member.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [
      { data: authResult, error: authError },
      { data: profile, error: profileError },
      { data: skills, error: skillsError },
      { data: assignedCategories, error: assignedCategoriesError },
      { data: allCategories, error: categoriesError },
      { data: ward, error: wardError },
    ] = await Promise.all([
      supabaseAdmin.auth.admin.getUserById(data.user_id),
      context.supabase
        .from("profiles")
        .select("full_name, mobile_number, date_of_birth")
        .eq("user_id", data.user_id)
        .maybeSingle(),
      context.supabase
        .from("staff_skills")
        .select("skill_name")
        .eq("user_id", data.user_id)
        .order("created_at", { ascending: true }),
      context.supabase
        .from("staff_job_categories")
        .select("category_id")
        .eq("user_id", data.user_id),
      context.supabase.from("job_categories").select("id, name"),
      context.supabase.from("wards").select("ward_number").eq("id", staffMember.ward_id).maybeSingle(),
    ]);

    if (authError || !authResult.user) throw new Error("Could not load staff account details.");
    if (profileError) throw new Error("Could not load staff personal details.");
    if (skillsError || assignedCategoriesError || categoriesError || wardError) {
      throw new Error("Could not load staff profile details.");
    }

    const metadata = (authResult.user.user_metadata ?? {}) as Record<string, unknown>;
    const metadataText = (key: string) => {
      const value = metadata[key];
      return typeof value === "string" ? value.trim() : "";
    };
    const categoryNames = new Map((allCategories ?? []).map((category) => [category.id, category.name]));
    const mappedCategories = (assignedCategories ?? [])
      .map((item) => categoryNames.get(item.category_id))
      .filter((name): name is string => Boolean(name));
    const rawPreferences = metadata["job_preferences"];
    const metadataPreferences = Array.isArray(rawPreferences)
      ? rawPreferences.filter((preference): preference is string => typeof preference === "string")
      : [];
    const selectedCategories = Array.from(
      new Set(
        mappedCategories.length > 0
          ? mappedCategories
          : metadataPreferences.map((preference) => categoryNames.get(preference) ?? preference),
      ),
    );
    const panchayath = staffMember.panchayaths as
      | { name: string | null; district: string | null }
      | null;

    return {
      user_id: data.user_id,
      avatar_url: metadataText("avatar_url"),
      rank: staffMember.rank,
      full_name: profile?.full_name || metadataText("full_name") || "Staff Member",
      mobile_number: profile?.mobile_number ?? "",
      // Only show the staff-entered email; never expose an internal sign-in alias.
      email: metadataText("email"),
      whatsapp_number: metadataText("whatsapp_number"),
      date_of_birth: profile?.date_of_birth ?? null,
      marital_status: metadataText("marital_status"),
      education: metadataText("education"),
      full_address: metadataText("full_address"),
      district: metadataText("district") || panchayath?.district || "",
      panchayath_name: panchayath?.name || "",
      ward_number: String(ward?.ward_number ?? staffMember.ward_number ?? ""),
      skills: (skills ?? []).map((skill) => skill.skill_name),
      selected_categories: selectedCategories,
      work_mode: metadataText("work_mode"),
      available_device: metadataText("available_device"),
      internet_facility: metadataText("internet_facility"),
      daily_availability: metadataText("daily_availability"),
      previous_experience: metadataText("previous_experience"),
      payment_preference: metadataText("payment_preference"),
      approval_status: staffMember.approval_status ?? "approved",
      is_active: staffMember.is_active,
      created_at: staffMember.created_at || authResult.user.created_at,
    };
  });
