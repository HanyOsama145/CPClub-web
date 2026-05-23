import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const firebaseConfig = {
  apiKey: "AIzaSyC_9o12ByZofdGg7YIW-qwGSdHgGeNe29o",
  authDomain: "cpc-training-7c305.firebaseapp.com",
  projectId: "cpc-training-7c305",
  storageBucket: "cpc-training-7c305.appspot.com",
  messagingSenderId: "611158004257",
  appId: "1:611158004257:web:9c514b27915b1e15edc960"
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials in .env.local");
  process.exit(1);
}

const app = initializeApp(firebaseConfig);
const firestore = getFirestore(app);
const supabase = createClient(supabaseUrl, supabaseKey);

import crypto from "crypto";
function toUUID(firebaseUid: string): string {
  if (!firebaseUid) return "";
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(firebaseUid)) return firebaseUid;
  const hash = crypto.createHash('md5').update(firebaseUid).digest('hex');
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(13, 16)}-8${hash.substring(17, 20)}-${hash.substring(20, 32)}`;
}

const parseDate = (dateVal: any) => {
  if (!dateVal) return new Date().toISOString();
  try {
    if (dateVal.seconds) {
      return new Date(dateVal.seconds * 1000).toISOString();
    }
    if (typeof dateVal === 'string' || typeof dateVal === 'number') {
      const d = new Date(dateVal);
      if (!isNaN(d.getTime())) return d.toISOString();
    }
  } catch (e) { }
  return new Date().toISOString();
};

async function migrateData() {
  console.log("Starting Firebase to Supabase migration...");
  
  // Mapping from Firebase UID -> new Supabase Auth UUID
  const uidMap: Record<string, string> = {};

  try {
    console.log("Fetching users from Firebase...");
    const usersSnapshot = await getDocs(collection(firestore, "users"));
    const firebaseUsers = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    console.log(`Found ${firebaseUsers.length} users. Creating in Supabase Auth...`);

    for (const fbUser of firebaseUsers) {
      const email = fbUser.email || `${fbUser.id}@cpclub.placeholder.com`;
      
      // Check if user already exists
      const { data: existingUser } = await supabase.from('users').select('id').eq('email', email).single();
      
      let supabaseUserId = "";

      if (existingUser) {
        supabaseUserId = existingUser.id;
        console.log(`User ${email} already exists with ID ${supabaseUserId}`);
      } else {
        // Create user in auth.users
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
          email: email,
          password: "Welcome@CPClub2026",
          email_confirm: true
        });

        if (authError) {
          if (authError.message.includes("already been registered") || authError.message.includes("already exists")) {
            // Find the user manually
            const { data: listData } = await supabase.auth.admin.listUsers();
            const user = listData.users.find(u => u.email === email);
            if (user) {
              supabaseUserId = user.id;
              console.log(`Found existing auth user ${email} with ID ${supabaseUserId}`);
            } else {
              console.error(`Could not find existing user for ${email} in auth.users`);
              continue;
            }
          } else {
            console.error(`Error creating auth user for ${email}:`, authError.message);
            continue;
          }
        } else {
          supabaseUserId = authData.user.id;
          console.log(`Created auth user ${email} with ID ${supabaseUserId}`);
        }
      }
      
      uidMap[fbUser.id] = supabaseUserId;

      // Now upsert the public.users record to guarantee it exists
      const { error: upsertError } = await supabase.from("users").upsert({
        id: supabaseUserId,
        email: email,
        name: fbUser.name || "",
        role: fbUser.role || "coach",
        photo_url: fbUser.photoURL || null,
        created_at: parseDate(fbUser.createdAt),
      }, { onConflict: 'id' });

      if (upsertError) {
        console.error(`Error upserting public.users for ${email}:`, upsertError.message);
      }
    }
    
    console.log("Users migration completed. Firebase UID mapping generated.");

    console.log("Fetching tasks from Firebase...");
    const tasksSnapshot = await getDocs(collection(firestore, "tasks"));
    const tasks = tasksSnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: toUUID(doc.id),
        title: data.title || "Untitled",
        type: data.type || "Other",
        level: data.level || "",
        deadline: data.date || data.deadline || null,
        assigned_to: (data.assignedTo || []).map((uid: string) => uidMap[uid] || toUUID(uid)),
        status: data.status || "In Progress",
        comment: data.comment || "",
        notes: data.notes || "",
        session_type: data.sessionType || [],
        extra_type: data.extraType || "",
        sheet_number: data.sheetNumber || "",
        upsolving_recorded: data.upsolvingRecorded || false,
        excuses: (data.excuses || []).map((ex: any) => ({
          ...ex,
          coachId: uidMap[ex.coachId] || toUUID(ex.coachId)
        })),
        created_by: data.createdBy ? (uidMap[data.createdBy] || toUUID(data.createdBy)) : null,
        created_at: parseDate(data.createdAt),
      };
    });

    console.log(`Found ${tasks.length} tasks. Inserting into Supabase...`);
    
    for (const task of tasks) {
      // Clear out the tasks table using Firebase IDs previously so we don't duplicate
      const { error } = await supabase.from("tasks").upsert(task, { onConflict: 'id' });
      if (error) {
        console.error(`Error inserting task ${task.id}:`, error.message);
      }
    }
    console.log("Tasks migration completed.");

  } catch (err) {
    console.error("Migration failed:", err);
  }
}

migrateData().then(() => {
  console.log("Migration script finished.");
  process.exit(0);
});
