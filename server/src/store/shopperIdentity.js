// Mobile credentials use a reserved storage key, never an email destination.
export const mobileKey = digits => 'phone.' + digits + '@mobile.mrcas.invalid';
export const contactEmail = value => !/@(mobile|google)\.mrcas\.invalid$/i.test(value);
export function publicShopper(user,profile) {
  const {email,...info}=user;
  return {...info,...profile,...(email && contactEmail(email)?{email}:{})};
}
