"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
var app_1 = require("firebase/app");
var firestore_1 = require("firebase/firestore");
var supabase_js_1 = require("@supabase/supabase-js");
var dotenv = require("dotenv");
var path_1 = require("path");
// Load environment variables from .env.local
dotenv.config({ path: path_1.default.resolve(process.cwd(), ".env.local") });
// Firebase config — loaded from environment variables (DO NOT hardcode secrets)
var firebaseConfig = {
    apiKey: process.env.FIREBASE_API_KEY || "",
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || "",
    projectId: process.env.FIREBASE_PROJECT_ID || "",
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "",
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "",
    appId: process.env.FIREBASE_APP_ID || ""
};
// Supabase config
var supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
var supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase credentials in .env.local");
    process.exit(1);
}
// Initialize clients
var app = (0, app_1.initializeApp)(firebaseConfig);
var firestore = (0, firestore_1.getFirestore)(app);
var supabase = (0, supabase_js_1.createClient)(supabaseUrl, supabaseKey);
function migrateData() {
    return __awaiter(this, void 0, void 0, function () {
        var usersSnapshot, users, _i, users_1, user, error, tasksSnapshot, tasks, _a, tasks_1, task, error, err_1;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0:
                    console.log("Starting Firebase to Supabase migration...");
                    _b.label = 1;
                case 1:
                    _b.trys.push([1, 12, , 13]);
                    // 1. Migrate Users
                    console.log("Fetching users from Firebase...");
                    return [4 /*yield*/, (0, firestore_1.getDocs)((0, firestore_1.collection)(firestore, "users"))];
                case 2:
                    usersSnapshot = _b.sent();
                    users = usersSnapshot.docs.map(function (doc) {
                        var data = doc.data();
                        return {
                            id: doc.id,
                            email: data.email || "",
                            name: data.name || "",
                            role: data.role || "coach",
                            photo_url: data.photoURL || null,
                            created_at: data.createdAt ? new Date(data.createdAt.seconds * 1000).toISOString() : new Date().toISOString(),
                        };
                    });
                    console.log("Found ".concat(users.length, " users. Inserting into Supabase..."));
                    _i = 0, users_1 = users;
                    _b.label = 3;
                case 3:
                    if (!(_i < users_1.length)) return [3 /*break*/, 6];
                    user = users_1[_i];
                    return [4 /*yield*/, supabase.from("users").upsert(user, { onConflict: 'id' })];
                case 4:
                    error = (_b.sent()).error;
                    if (error) {
                        console.error("Error inserting user ".concat(user.id, ":"), error.message);
                    }
                    _b.label = 5;
                case 5:
                    _i++;
                    return [3 /*break*/, 3];
                case 6:
                    console.log("Users migration completed (with any errors logged above).");
                    // 2. Migrate Tasks
                    console.log("Fetching tasks from Firebase...");
                    return [4 /*yield*/, (0, firestore_1.getDocs)((0, firestore_1.collection)(firestore, "tasks"))];
                case 7:
                    tasksSnapshot = _b.sent();
                    tasks = tasksSnapshot.docs.map(function (doc) {
                        var data = doc.data();
                        return {
                            id: doc.id,
                            title: data.title || "Untitled",
                            type: data.type || "Other",
                            level: data.level || "",
                            deadline: data.date || data.deadline || null,
                            assigned_to: data.assignedTo || [],
                            status: data.status || "In Progress",
                            comment: data.comment || "",
                            notes: data.notes || "",
                            session_type: data.sessionType || [],
                            extra_type: data.extraType || "",
                            sheet_number: data.sheetNumber || "",
                            upsolving_recorded: data.upsolvingRecorded || false,
                            excuses: data.excuses || [],
                            created_by: data.createdBy || null,
                            created_at: data.createdAt ? new Date(data.createdAt.seconds * 1000).toISOString() : new Date().toISOString(),
                        };
                    });
                    console.log("Found ".concat(tasks.length, " tasks. Inserting into Supabase..."));
                    _a = 0, tasks_1 = tasks;
                    _b.label = 8;
                case 8:
                    if (!(_a < tasks_1.length)) return [3 /*break*/, 11];
                    task = tasks_1[_a];
                    return [4 /*yield*/, supabase.from("tasks").upsert(task, { onConflict: 'id' })];
                case 9:
                    error = (_b.sent()).error;
                    if (error) {
                        console.error("Error inserting task ".concat(task.id, ":"), error.message);
                    }
                    _b.label = 10;
                case 10:
                    _a++;
                    return [3 /*break*/, 8];
                case 11:
                    console.log("Tasks migration completed (with any errors logged above).");
                    return [3 /*break*/, 13];
                case 12:
                    err_1 = _b.sent();
                    console.error("Migration failed:", err_1);
                    return [3 /*break*/, 13];
                case 13: return [2 /*return*/];
            }
        });
    });
}
migrateData().then(function () {
    console.log("Migration script finished.");
    process.exit(0);
});
