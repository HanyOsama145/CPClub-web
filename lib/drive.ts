import { google } from "googleapis";
import { Readable } from "stream";

// Normalize a PEM private key coming from an environment variable.
// Env storage can escape newlines in several ways depending on the host
// (Vercel, .env files, shell quoting): real newlines, single-escaped "\n",
// or double-escaped "\\n". Handle all of them so the key parses correctly.
function normalizePrivateKey(key?: string): string | undefined {
  if (!key) return key;
  let k = key.trim();
  // Strip accidental surrounding quotes. This is a very common mistake when
  // copying a quoted value from a .env file into a hosting dashboard (Vercel),
  // which — unlike dotenv — stores the quotes literally and breaks the PEM.
  if ((k.startsWith('"') && k.endsWith('"')) || (k.startsWith("'") && k.endsWith("'"))) {
    k = k.slice(1, -1);
  }
  return k
    .replace(/\\r/g, "")      // strip escaped carriage returns
    .replace(/\\\\n/g, "\n")  // double-escaped \\n -> newline
    .replace(/\\n/g, "\n")    // single-escaped \n  -> newline
    .trim();
}

// Initialize the Google Auth client
const auth = new google.auth.GoogleAuth({
  credentials: {
    client_email: process.env.GOOGLE_CLIENT_EMAIL,
    private_key: normalizePrivateKey(process.env.GOOGLE_PRIVATE_KEY),
  },
  scopes: ["https://www.googleapis.com/auth/drive"],
});

const drive = google.drive({ version: "v3", auth });

export const ROOT_FOLDER_ID = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID!;

/**
 * List all files and folders inside a specific Google Drive folder.
 */
export async function listDriveFiles(folderId: string = ROOT_FOLDER_ID) {
  try {
    const res = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: "files(id, name, mimeType, webViewLink, webContentLink, iconLink, createdTime, size)",
      orderBy: "folder, name", // Folders first, then alphabetically
    });
    return res.data.files || [];
  } catch (error) {
    console.error("Error listing Drive files:", error);
    throw error;
  }
}

/**
 * Create a new folder inside a specific Google Drive folder.
 */
export async function createDriveFolder(name: string, parentFolderId: string = ROOT_FOLDER_ID) {
  try {
    const fileMetadata = {
      name: name,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentFolderId],
    };
    
    const res = await drive.files.create({
      requestBody: fileMetadata,
      fields: "id, name",
    });
    
    // Make the new folder accessible to anyone with the link
    await drive.permissions.create({
      fileId: res.data.id!,
      requestBody: {
        role: 'reader',
        type: 'anyone',
      },
    });

    return res.data;
  } catch (error) {
    console.error("Error creating Drive folder:", error);
    throw error;
  }
}


/**
 * Upload a file to Google Drive.
 */
export async function uploadDriveFile(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string,
  parentFolderId: string = ROOT_FOLDER_ID
) {
  try {
    const fileMetadata = {
      name: fileName,
      parents: [parentFolderId],
    };
    
    const media = {
      mimeType: mimeType,
      body: Readable.from(fileBuffer),
    };

    const res = await drive.files.create({
      requestBody: fileMetadata,
      media: media,
      fields: "id, name, webViewLink, webContentLink",
    });

    // Make the file publicly accessible
    await drive.permissions.create({
      fileId: res.data.id!,
      requestBody: {
        role: "reader",
        type: "anyone",
      },
    });

    return res.data;
  } catch (error) {
    console.error("Error uploading to Drive:", error);
    throw error;
  }
}

/**
 * Delete a file or folder from Google Drive.
 */
export async function deleteDriveFile(fileId: string) {
  try {
    await drive.files.delete({ fileId });
    return true;
  } catch (error) {
    console.error("Error deleting Drive file:", error);
    throw error;
  }
}
