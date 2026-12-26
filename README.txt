MASTI BROTHERS TV — VIDEO UPLOAD SYSTEM (SUPABASE)

WHAT THIS VERSION DOES
- Public home page loads published videos from a shared online Supabase database.
- Admin sign-in through Supabase Auth.
- Upload MP4/WebM/MOV video file (up to 100 MB in this starter) or add a YouTube URL.
- Optional thumbnail, title, description, Videos/Shorts category.
- Publish/unpublish, edit and delete.
- New published videos appear on the public home page for all visitors.
- Custom demo pre-roll ads remain removed.

IMPORTANT LIMITATIONS
- This ZIP is code-ready but NOT connected to your Supabase project yet. You must create a Supabase project and configure it using the steps below.
- GitHub Pages alone cannot provide shared uploads/database. Supabase supplies that backend.
- Free storage/bandwidth limits apply. Large video libraries may require a paid plan. Do not upload copyrighted videos without permission.
- Never put a Supabase service_role key in config.js. Use only the anon/public key.
- Disable public sign-ups in Supabase Auth after creating your admin user. Only your admin account should be allowed to sign in.
- The current SQL policies treat any authenticated account as an admin. Therefore disable public sign-ups and create only your trusted admin account.
- This setup is not an ad network and does not activate ad earnings.

SETUP — DO THIS ONCE
1. Open https://supabase.com/ and create a project.
2. In Supabase Dashboard, open SQL Editor, paste all content from supabase-setup.sql, and run it.
3. Open Authentication > Users and add your admin user (email/password). Disable public sign-ups in Authentication settings.
4. Open Project Settings > API. Copy the Project URL and anon/public key.
5. Open config.js and replace:
   PASTE_YOUR_SUPABASE_PROJECT_URL_HERE
   PASTE_YOUR_SUPABASE_ANON_KEY_HERE
   with your own Project URL and anon/public key.
6. Save the files.
7. Upload the contents of this folder (not the ZIP itself) to your NEW GitHub repository, then enable GitHub Pages from main / root.
8. Open your site URL/admin.html, sign in with the admin user, and upload a test video.
9. Open the home page in another browser/private tab to verify that the published video appears.

VIDEO UPLOAD
- Choose "Upload MP4 from phone", select the file, add title/category, then Publish Video.
- Or choose "YouTube link" and paste the public YouTube URL.
- Editing a video without selecting a replacement file keeps its previous uploaded file.
- For uploaded video, the website plays the file from Supabase Storage. For YouTube, it uses the YouTube embed.

CHANNEL
https://www.youtube.com/@MastiBrothers-u9i

SECURITY
Never share passwords, OTPs, secret tokens or service_role keys in chat or screenshots.


IMPORTANT SECURITY SETUP:
- Do not enable public sign-ups. Create only the intended admin user yourself.
- After creating the user in Authentication > Users, copy that user's UUID.
- In SQL Editor, run this statement after replacing the UUID:
  insert into public.admin_users (user_id) values ('PASTE_ADMIN_USER_UUID_HERE');
- Do not put the Supabase service_role key in config.js. Use only the anon/public key.
- Never share your password, OTP, or secret keys in chat.
- Uploaded video files are limited to 100 MB in this starter. Supabase plan/storage limits and costs may apply.
- Upload only videos and images you own or have permission to use.
