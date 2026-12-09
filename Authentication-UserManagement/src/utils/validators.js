const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[0-9]{10}$/;
function cleanString(value) { return typeof value === 'string' ? value.trim() : ''; }
function validateRegistration(body) {
  const name = cleanString(body.name), usn = cleanString(body.usn).toUpperCase();
  const phone = cleanString(body.phone), email = cleanString(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (name.length < 2 || name.length > 80) return 'Name must contain 2–80 characters';
  if (usn.length < 3 || usn.length > 30) return 'Enter a valid USN';
  if (!PHONE.test(phone)) return 'Phone number must contain exactly 10 digits';
  if (!EMAIL.test(email)) return 'Enter a valid email address';
  if (password.length < 8 || password.length > 72) return 'Password must contain 8–72 characters';
  return null;
}
module.exports = { cleanString, validateRegistration, EMAIL, PHONE };
