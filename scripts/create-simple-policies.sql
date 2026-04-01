-- Delete the wizard-generated policies first
DROP POLICY IF EXISTS "Give anon users access to JPG images in folder 12uc7yi_0" ON storage.objects;
DROP POLICY IF EXISTS "Give anon users access to JPG images in folder 12uc7yi_1" ON storage.objects;
DROP POLICY IF EXISTS "Give anon users access to JPG images in folder 12uc7yi_2" ON storage.objects;
DROP POLICY IF EXISTS "Give anon users access to JPG images in folder 12uc7yi_3" ON storage.objects;

-- Create simple, permissive policies for staff-files bucket
-- These allow ALL file types, not just JPG

-- 1. Allow anyone to upload files
CREATE POLICY "staff_files_insert_policy"
ON storage.objects FOR INSERT
TO public
WITH CHECK (bucket_id = 'staff-files');

-- 2. Allow anyone to view files
CREATE POLICY "staff_files_select_policy"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'staff-files');

-- 3. Allow anyone to update files
CREATE POLICY "staff_files_update_policy"
ON storage.objects FOR UPDATE
TO public
USING (bucket_id = 'staff-files')
WITH CHECK (bucket_id = 'staff-files');

-- 4. Allow anyone to delete files
CREATE POLICY "staff_files_delete_policy"
ON storage.objects FOR DELETE
TO public
USING (bucket_id = 'staff-files');

-- Verify the policies
SELECT 
    policyname,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage'
AND policyname LIKE 'staff_files%'
ORDER BY policyname;

