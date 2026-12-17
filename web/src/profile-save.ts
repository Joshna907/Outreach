import { fromProfile, toProfile, type Profile, type ProfileFormData } from './model.js';

// A slow save must not replace edits made after the request began.
export function profileFormAfterSave(current: ProfileFormData, submitted: ProfileFormData, saved: Profile): ProfileFormData {
  return JSON.stringify(toProfile(current)) === JSON.stringify(toProfile(submitted)) ? fromProfile(saved) : current;
}
