export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
export const toInput = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const money = (n) => `Tk ${n || 0}`;
export const DEPARTMENTS = ['Software Engineering', 'Computer Science & Engineering', 'Electrical & Electronic Engineering', 'Business Administration', 'English', 'Law', 'Civil Engineering', 'Other'];

// Uploaded covers are stored on the API server as "/uploads/covers/xxx.jpg".
// In development the Vite proxy serves them. If the API is on another host (VITE_API_URL), point the image there.
const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '');
export const coverSrc = (url) => (url && url.startsWith('/uploads/') ? API_ORIGIN + url : url);
