export const STAFF_TITLES = ['Dr.', 'Nurse', 'Miss', 'Ms.', 'Mr.', 'Mrs.'];

export const getStaffTitle = (staff) => staff?.title || 'Dr.';

export const getStaffDisplayName = (staff, fallbackName = 'Clinic staff') =>
  `${getStaffTitle(staff)} ${staff?.user?.name?.trim() || fallbackName}`;
