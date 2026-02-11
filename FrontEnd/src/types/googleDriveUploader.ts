import { toast } from "sonner";

declare global {
  interface Window {
    gapi: any;
    google: any;
  }
}

interface UploadOptions {
  userId?: string; // User ID for organizing files
  onProgress?: (progress: number) => void;
  abortController?: AbortController;
}

// Improved helper function to get user's actual email
const getCurrentUserEmail = (): string => {
  try {
    // PRIORITY 1: Check direct userEmail key first (most common in your app)
    const directEmail = localStorage.getItem('userEmail');
    if (directEmail && directEmail.includes('@')) {
      console.log('Found email in userEmail key:', directEmail);
      return directEmail;
    }
    
    // PRIORITY 2: Try multiple localStorage keys where user data might be stored
    const userKeys = ['user', 'userData', 'currentUser', 'authUser', 'userInfo'];
    
    for (const key of userKeys) {
      const userData = localStorage.getItem(key);
      if (userData) {
        try {
          const user = JSON.parse(userData);
          // Try different email property names
          const email = user.email || user.userEmail || user.googleEmail || 
                       user.Email || user.UserEmail || user.Gmail || user.gmail ||
                       (user.profile && user.profile.email) ||
                       (user.user && user.user.email);
          
          if (email && typeof email === 'string' && email.includes('@')) {
            console.log(`Found email in ${key}:`, email);
            return email;
          }
        } catch (e) {
          // Continue to next key
        }
      }
    }
    
    // Also check sessionStorage as fallback
    for (const key of userKeys) {
      const userData = sessionStorage.getItem(key);
      if (userData) {
        try {
          const user = JSON.parse(userData);
          const email = user.email || user.userEmail || user.googleEmail;
          if (email && typeof email === 'string' && email.includes('@')) {
            console.log(`Found email in sessionStorage ${key}:`, email);
            return email;
          }
        } catch (e) {
          // Continue
        }
      }
    }
    
    console.warn('No valid email found in localStorage/sessionStorage - returning empty to prevent "New Folder" creation');
    return '';
  } catch (error) {
    console.error('Error getting user email:', error);
    return '';
  }
};

  export const uploadFileToGoogleDrive = async (file: File, options?: UploadOptions): Promise<any | null> => {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const apiKey = import.meta.env.VITE_GOOGLE_API_KEY;
  
  if (!clientId || !apiKey) {
    toast.error("Missing Google API credentials.");
    return null;
  }

  try {
    // ✅ Better Google API initialization with error handling
    if (!window.gapi || !window.gapi.load) {
      // Load Google API dynamically
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://apis.google.com/js/api.js';
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
      });
    }

    // Initialize gapi client
    await new Promise<void>((resolve, reject) => {
      window.gapi.load('client', {
        callback: resolve,
        onerror: reject,
        timeout: 10000,
        ontimeout: () => reject(new Error('Google API load timeout'))
      });
    });

    if (!window.gapi.client || !window.gapi.client.init) {
      throw new Error('Google API client not loaded');
    }

    // Initialize client
    await window.gapi.client.init({
      apiKey,
      discoveryDocs: ["https://www.googleapis.com/discovery/v1/apis/drive/v3/rest"],
    });

    console.log("✅ Google API initialized successfully");
    
    // Rest of your upload logic...
  } catch (error) {
    console.error("❌ Google API initialization error:", error);
    toast.error("Google Drive service is currently unavailable. Please try again later.");
    return null;
  }
};

// Upload to NexoraUploads with user folder structure and progress tracking
export const uploadToNexoraUploads = async (
  file: File, 
  userId?: string,
  onProgress?: (progress: number) => void,
  abortController?: AbortController
): Promise<any | null> => {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const apiKey = import.meta.env.VITE_GOOGLE_API_KEY;

  if (!clientId || !apiKey) {
    toast.error("Missing Google API credentials.");
    return null;
  }

  // Use provided userId or get from localStorage
  const userEmail = userId || getCurrentUserEmail();
  
  console.log('uploadToNexoraUploads for user:', userEmail);

  // Load Google API
  await new Promise<void>((resolve) => {
    window.gapi.load("client", async () => {
      await window.gapi.client.init({
        apiKey,
        discoveryDocs: ["https://www.googleapis.com/discovery/v1/apis/drive/v3/rest"],
      });
      resolve();
    });
  });

  const tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: "https://www.googleapis.com/auth/drive.file",
    ux_mode: "popup",
    callback: () => {},
  });

  return new Promise((resolve, reject) => {
    tokenClient.callback = async (tokenResponse: any) => {
      if (!tokenResponse.access_token) {
        toast.error("Google Drive authentication failed.");
        reject("No access token");
        return;
      }

      try {
        const accessToken = tokenResponse.access_token;

        // 1. Check/create NexoraUploads main folder
        const mainSearch = await window.gapi.client.drive.files.list({
          q: `name='NexoraUploads' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
          fields: "files(id,name)"
        });

        let mainFolder = mainSearch.result.files[0];

        if (!mainFolder) {
          const created = await window.gapi.client.drive.files.create({
            resource: {
              name: "NexoraUploads",
              mimeType: "application/vnd.google-apps.folder"
            },
            fields: "id,name"
          });
          mainFolder = created.result;

          // Make main folder public
          await window.gapi.client.drive.permissions.create({
            fileId: mainFolder.id,
            resource: {
              role: "reader",
              type: "anyone",
            },
            fields: "id",
          });
        }

        // 2. Check/create user subfolder with ACTUAL email
        const userSearch = await window.gapi.client.drive.files.list({
          q: `'${mainFolder.id}' in parents and name='${userEmail}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
          fields: "files(id,name)"
        });

        console.log('User folder search for NexoraUploads:', userSearch.result.files);

        let userFolder = userSearch.result.files[0];

        if (!userFolder) {
          const newUserFolder = await window.gapi.client.drive.files.create({
            resource: {
              name: userEmail, // Use actual email
              mimeType: "application/vnd.google-apps.folder",
              parents: [mainFolder.id]
            },
            fields: "id,name"
          });

          userFolder = newUserFolder.result;
          
          // Make user folder public
          await window.gapi.client.drive.permissions.create({
            fileId: userFolder.id,
            resource: {
              role: "reader",
              type: "anyone",
            },
            fields: "id",
          });
        }

        // 3. Generate unique filename
        const uniqueId = `${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
        const fileExtension = file.name.split('.').pop();
        const fileNameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
        const uniqueFileName = `${uniqueId}_${fileNameWithoutExt}.${fileExtension}`;

        const metadata = {
          name: uniqueFileName,
          mimeType: file.type,
          parents: [userFolder.id],
        };

        const form = new FormData();
        form.append(
          "metadata",
          new Blob([JSON.stringify(metadata)], { type: "application/json" })
        );
        form.append("file", file);

        // Use XMLHttpRequest for progress tracking
        const xhr = new XMLHttpRequest();
        
        // Track upload progress
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable && onProgress) {
            const percentComplete = Math.round((e.loaded / e.total) * 100);
            onProgress(percentComplete);
          }
        });

        // Handle abort
        if (abortController) {
          abortController.signal.addEventListener('abort', () => {
            xhr.abort();
          });
        }

        xhr.addEventListener('load', async () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            const uploadedFile = JSON.parse(xhr.responseText);
            
            // FIXED: Use proper preview/thumbnail URLs based on file type
            let fileUrl;
            if (file.type.startsWith('image/')) {
              // For images, use thumbnail URL for viewing
              fileUrl = `https://drive.google.com/thumbnail?id=${uploadedFile.id}&sz=w1000`;
            } else {
              // For other files, use preview URL
              fileUrl = `https://drive.google.com/file/d/${uploadedFile.id}/preview`;
            }
            
            // Make file publicly accessible
            try {
              await window.gapi.client.drive.permissions.create({
                fileId: uploadedFile.id,
                resource: {
                  role: "reader",
                  type: "anyone",
                },
                fields: "id",
              });
            } catch (permError) {
              console.log("Note: File permissions not set, but file might still be accessible");
            }

            // FIXED: Return proper URLs for viewing
            resolve({
              id: uploadedFile.id,
              name: file.name, // Use original filename for display
              originalName: file.name,
              url: fileUrl,
              directLink: `https://drive.google.com/uc?export=view&id=${uploadedFile.id}`,
              downloadLink: `https://drive.google.com/uc?export=download&id=${uploadedFile.id}`,
              webViewLink: `https://drive.google.com/file/d/${uploadedFile.id}/view`,
              mimeType: file.type,
              size: file.size,
              uploadedBy: userEmail,
              userEmail: userEmail,
              userFolder: userEmail,
              uploadedAt: new Date(),
              isImage: file.type.startsWith('image/'),
              drive: true
            });
          } else {
            reject('Upload failed');
          }
        });

        xhr.addEventListener('error', () => {
          reject('Upload failed');
        });

        xhr.addEventListener('abort', () => {
          reject('Upload cancelled');
        });

        xhr.open('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink,mimeType,size');
        xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
        xhr.send(form);
      } catch (error) {
        console.error(error);
        toast.error("Error uploading to NexoraUploads.");
        reject(error);
      }
    };

    tokenClient.requestAccessToken();
  });
};

// Upload avatar specifically to avatars folder with progress tracking
export const uploadAvatarToGoogleDrive = async (
  file: File, 
  userId?: string,
  onProgress?: (progress: number) => void,
  abortController?: AbortController
): Promise<string | null> => {
  try {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    const apiKey = import.meta.env.VITE_GOOGLE_API_KEY;

    if (!clientId || !apiKey) {
      toast.error("Missing Google API credentials.");
      return null;
    }

    // Use provided userId or get from localStorage
    const userEmail = userId || getCurrentUserEmail();
    
    console.log('uploadAvatarToGoogleDrive for user:', userEmail);

    // Load Google API
    await new Promise<void>((resolve) => {
      window.gapi.load("client", async () => {
        await window.gapi.client.init({
          apiKey,
          discoveryDocs: ["https://www.googleapis.com/discovery/v1/apis/drive/v3/rest"],
        });
        resolve();
      });
    });

    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "https://www.googleapis.com/auth/drive.file",
      ux_mode: "popup",
      callback: () => {},
    });

    return new Promise((resolve, reject) => {
      tokenClient.callback = async (tokenResponse: any) => {
        if (!tokenResponse.access_token) {
          toast.error("Google Drive authentication failed.");
          reject("No access token");
          return;
        }

        try {
          const accessToken = tokenResponse.access_token;

          // 1. Check/create NexoraAvatars folder
          const mainSearch = await window.gapi.client.drive.files.list({
            q: `name='NexoraAvatars' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
            fields: "files(id,name)"
          });

          let mainFolder = mainSearch.result.files[0];

          if (!mainFolder) {
            const created = await window.gapi.client.drive.files.create({
              resource: {
                name: "NexoraAvatars",
                mimeType: "application/vnd.google-apps.folder"
              },
              fields: "id,name"
            });
            mainFolder = created.result;

            // Make folder public
            await window.gapi.client.drive.permissions.create({
              fileId: mainFolder.id,
              resource: {
                role: "reader",
                type: "anyone",
              },
              fields: "id",
            });
          }

          // 2. Check/create user subfolder with ACTUAL email
          const userSearch = await window.gapi.client.drive.files.list({
            q: `'${mainFolder.id}' in parents and name='${userEmail}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
            fields: "files(id,name)"
          });

          console.log('User folder search for NexoraAvatars:', userSearch.result.files);

          let userFolder = userSearch.result.files[0];

          if (!userFolder) {
            const newUser = await window.gapi.client.drive.files.create({
              resource: {
                name: userEmail, // Use actual email
                mimeType: "application/vnd.google-apps.folder",
                parents: [mainFolder.id]
              },
              fields: "id,name"
            });

            userFolder = newUser.result;
            
            // Make user folder public
            await window.gapi.client.drive.permissions.create({
              fileId: userFolder.id,
              resource: {
                role: "reader",
                type: "anyone",
              },
              fields: "id",
            });
          }

          // 3. Generate unique filename
          const uniqueName = `avatar_${Date.now()}_${crypto.randomUUID()}.${file.name.split(".").pop()}`;

          const metadata = {
            name: uniqueName,
            mimeType: file.type,
            parents: [userFolder.id],
          };

          const form = new FormData();
          form.append(
            "metadata",
            new Blob([JSON.stringify(metadata)], { type: "application/json" })
          );
          form.append("file", file);

          // Use XMLHttpRequest for progress tracking
          const xhr = new XMLHttpRequest();
          
          // Track upload progress
          xhr.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable && onProgress) {
              const percentComplete = Math.round((e.loaded / e.total) * 100);
              onProgress(percentComplete);
            }
          });

          // Handle abort
          if (abortController) {
            abortController.signal.addEventListener('abort', () => {
              xhr.abort();
            });
          }

          xhr.addEventListener('load', async () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              const uploadedFile = JSON.parse(xhr.responseText);
              
              // ✅ USE THUMBNAIL URL - THIS WORKS!
              const thumbnailUrl = `https://drive.google.com/thumbnail?id=${uploadedFile.id}&sz=w1000`;
              
              console.log("Avatar uploaded successfully. Thumbnail URL:", thumbnailUrl);
              
              // Make file publicly accessible
              try {
                await window.gapi.client.drive.permissions.create({
                  fileId: uploadedFile.id,
                  resource: {
                    role: "reader",
                    type: "anyone",
                  },
                  fields: "id",
                });
              } catch (permError) {
                console.log("Note: File permissions not set, but thumbnail might still work");
              }

              resolve(thumbnailUrl);
            } else {
              reject('Upload failed');
            }
          });

          xhr.addEventListener('error', () => {
            reject('Upload failed');
          });

          xhr.addEventListener('abort', () => {
            reject('Upload cancelled');
          });

          xhr.open('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name');
          xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
          xhr.send(form);
        } catch (error) {
          console.error(error);
          toast.error("Error uploading avatar.");
          reject(error);
        }
      };

      tokenClient.requestAccessToken();
    });
  } catch (err) {
    console.error("Avatar upload error:", err);
    return null;
  }
};

// Upload attachment to Google Drive under NexoraAttachments/<userId>/ with progress tracking
export interface AttachmentUploadOptions {
  userId?: string;
  onProgress?: (progress: { percentage: number }) => void;
  signal?: AbortSignal;
}

export const uploadAttachmentToGoogleDrive = async (
  file: File, 
  options?: AttachmentUploadOptions | string | { userId?: string; onProgress?: (progress: any) => void; signal?: AbortSignal },
  onProgressLegacy?: (progress: number) => void,
  abortControllerLegacy?: AbortController
): Promise<any | null> => {
  // Support both old signature (userId as string) and new signature (options object)
  let userId: string | undefined;
  let onProgress: ((progress: { percentage: number }) => void) | undefined;
  let signal: AbortSignal | undefined;

  if (typeof options === 'string') {
    // Legacy call: uploadAttachmentToGoogleDrive(file, userId, onProgress, abortController)
    userId = options;
    onProgress = onProgressLegacy ? (p) => onProgressLegacy(p.percentage) : undefined;
    signal = abortControllerLegacy?.signal;
  } else if (options) {
    // New call: uploadAttachmentToGoogleDrive(file, { userId, onProgress, signal })
    userId = options.userId;
    onProgress = options.onProgress;
    signal = options.signal;
  }

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const apiKey = import.meta.env.VITE_GOOGLE_API_KEY;

  if (!clientId || !apiKey) {
    toast.error("Missing Google API credentials.");
    return null;
  }

  // Use provided userId or get from localStorage
  const userEmail = userId || getCurrentUserEmail();
  
  // CRITICAL: Validate that we have a proper email before proceeding
  if (!userEmail || !userEmail.includes('@')) {
    console.error('Invalid or missing user email for Google Drive upload:', userEmail);
    toast.error("Please log in to upload files to Google Drive.");
    return null;
  }
  
  console.log('uploadAttachmentToGoogleDrive for user:', userEmail);

  await new Promise<void>((resolve) => {
    window.gapi.load("client", async () => {
      await window.gapi.client.init({
        apiKey,
        discoveryDocs: [
          "https://www.googleapis.com/discovery/v1/apis/drive/v3/rest"
        ],
      });
      resolve();
    });
  });

  const tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: "https://www.googleapis.com/auth/drive.file",
    ux_mode: "popup",
    callback: () => {},
  });

  return new Promise((resolve, reject) => {
    tokenClient.callback = async (tokenResponse: any) => {
      if (!tokenResponse.access_token) {
        toast.error("Google Drive authentication failed.");
        reject("No access token");
        return;
      }

      const accessToken = tokenResponse.access_token;

      try {
        // 1. Ensure Main App Folder Exists → NexoraAttachments
        const mainSearch = await window.gapi.client.drive.files.list({
          q: `name='NexoraAttachments' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
          fields: "files(id,name)"
        });

        let mainFolder = mainSearch.result.files[0];

        if (!mainFolder) {
          const newFolder = await window.gapi.client.drive.files.create({
            resource: {
              name: "NexoraAttachments",
              mimeType: "application/vnd.google-apps.folder",
            },
            fields: "id,name",
          });
          mainFolder = newFolder.result;

          // Make main folder public
          await window.gapi.client.drive.permissions.create({
            fileId: mainFolder.id,
            resource: {
              role: "reader",
              type: "anyone",
            },
            fields: "id",
          });
        }

        // 2. Ensure User Subfolder Exists → NexoraAttachments/<userEmail>
        const userSearch = await window.gapi.client.drive.files.list({
          q: `'${mainFolder.id}' in parents and name='${userEmail}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
          fields: "files(id,name)"
        });

        console.log('User folder search for NexoraAttachments:', userSearch.result.files);

        let userFolder = userSearch.result.files[0];

        if (!userFolder) {
          const newUserFolder = await window.gapi.client.drive.files.create({
            resource: {
              name: userEmail, // Use actual email
              mimeType: "application/vnd.google-apps.folder",
              parents: [mainFolder.id]
            },
            fields: "id,name",
          });

          userFolder = newUserFolder.result;
          
          // Make user folder public
          await window.gapi.client.drive.permissions.create({
            fileId: userFolder.id,
            resource: {
              role: "reader",
              type: "anyone",
            },
            fields: "id",
          });
        }

        // 3. Generate Unique Filename
        const uniqueId = `${Date.now()}_${crypto.randomUUID()}`;
        const ext = file.name.split('.').pop();
        const base = file.name.replace(/\.[^/.]+$/, "");

        const uniqueFileName = `${base}_${uniqueId}.${ext}`;

        // 4. Upload file into user folder
        const metadata = {
          name: uniqueFileName,
          mimeType: file.type,
          parents: [userFolder.id],
        };

        const form = new FormData();
        form.append(
          "metadata",
          new Blob([JSON.stringify(metadata)], { type: "application/json" })
        );
        form.append("file", file);

        // Use XMLHttpRequest for progress tracking and cancellation
        const xhr = new XMLHttpRequest();
        
        // Track upload progress
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable && onProgress) {
            const percentComplete = Math.round((e.loaded / e.total) * 100);
            onProgress({ percentage: percentComplete });
          }
        });

        // Handle abort
        if (signal) {
          signal.addEventListener('abort', () => {
            xhr.abort();
          });
        }

        xhr.addEventListener('load', async () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            const uploaded = JSON.parse(xhr.responseText);

            // 5. Make file public (anyone can download)
            try {
              await window.gapi.client.drive.permissions.create({
                fileId: uploaded.id,
                resource: {
                  role: "reader",
                  type: "anyone",
                },
                fields: "id",
              });

              // FIXED: Return proper URLs for viewing based on file type
              let viewUrl;
              if (file.type.startsWith('image/')) {
                viewUrl = `https://drive.google.com/thumbnail?id=${uploaded.id}&sz=w1000`;
              } else {
                viewUrl = `https://drive.google.com/file/d/${uploaded.id}/preview`;
              }

              resolve({
                id: uploaded.id,
                name: file.name, // Use original filename for display
                originalName: file.name,
                url: viewUrl,
                directLink: `https://drive.google.com/uc?export=view&id=${uploaded.id}`,
                downloadLink: `https://drive.google.com/uc?export=download&id=${uploaded.id}`,
                webViewLink: `https://drive.google.com/file/d/${uploaded.id}/view`,
                mimeType: file.type,
                uploadedBy: userEmail,
                userEmail: userEmail,
                userFolder: userEmail,
                uploadedAt: new Date(),
                drive: true,
                isImage: file.type.startsWith('image/')
              });
            } catch (permErr) {
              console.error("Permission error:", permErr);
              // Still resolve with the file, even if permission fails
              let viewUrl;
              if (file.type.startsWith('image/')) {
                viewUrl = `https://drive.google.com/thumbnail?id=${uploaded.id}&sz=w1000`;
              } else {
                viewUrl = `https://drive.google.com/file/d/${uploaded.id}/preview`;
              }

              resolve({
                id: uploaded.id,
                name: file.name,
                originalName: file.name,
                url: viewUrl,
                directLink: `https://drive.google.com/uc?export=view&id=${uploaded.id}`,
                downloadLink: `https://drive.google.com/uc?export=download&id=${uploaded.id}`,
                webViewLink: `https://drive.google.com/file/d/${uploaded.id}/view`,
                mimeType: file.type,
                uploadedBy: userEmail,
                userEmail: userEmail,
                userFolder: userEmail,
                uploadedAt: new Date(),
                drive: true,
                isImage: file.type.startsWith('image/')
              });
            }
          } else {
            reject('Upload failed');
          }
        });

        xhr.addEventListener('error', () => {
          reject('Upload failed');
        });

        xhr.addEventListener('abort', () => {
          reject('Upload cancelled');
        });

        xhr.open('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink');
        xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
        xhr.send(form);

      } catch (err) {
        console.error(err);
        toast.error("Error uploading to Google Drive.");
        reject(err);
      }
    };

    tokenClient.requestAccessToken();
  });
};

export default uploadFileToGoogleDrive;
