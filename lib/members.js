// Who gets in is private, so the Discord user ids live in two settings and not in this file. Each is a list with commas between the ids.
// If a setting is missing, its list is empty and nobody is let in.
const ids=v=>[...new Set((v||"").split(/[\s,]+/).filter(x=>/^\d{17,20}$/.test(x)))];

// MEMBER_IDS: Discord accounts that don't need the passphrase once they're signed in.
export const MEMBERS=ids(process.env.MEMBER_IDS);

// SHELF_OWNER_IDS: the Discord accounts that can open the private rulebooks (see api/shelf.js). Nobody else is ever sent them.
export const SHELF_OWNERS=ids(process.env.SHELF_OWNER_IDS);
