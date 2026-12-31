import {redactLoose} from "./names.js";
export const text=(v,max)=>typeof v==="string"&&v.length<=max?redactLoose(v).trim():null;
export const ID=/^[a-z0-9]{12,40}$/;
