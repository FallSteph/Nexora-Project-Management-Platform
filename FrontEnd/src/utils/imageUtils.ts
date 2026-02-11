export const getGoogleDriveImageUrl = (url: string): string => {
  if (!url) return '';
  
  // If it's already a thumbnail URL, use it directly
  if (url.includes('drive.google.com/thumbnail')) {
    return url;
  }
  
  // If it's a regular Google Drive URL, convert to thumbnail
  if (url.includes('drive.google.com')) {
    const fileIdMatch = url.match(/[-\w]{25,}/);
    if (fileIdMatch) {
      const fileId = fileIdMatch[0];
      // Use thumbnail with good quality (w1000 = width 1000px)
      return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`;
    }
  }
  
  return url;
};

export const isGoogleDriveUrl = (url: string): boolean => {
  return url.includes('drive.google.com');
};