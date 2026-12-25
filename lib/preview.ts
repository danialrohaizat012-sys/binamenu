// Only an explicitly paired, separate QA project may process preview writes.
export function qaOrigin(){
 const ref=process.env.BM_QA_PROJECT_REF;
 if(!ref || !/^[a-z0-9]{20}$/.test(ref) ||
 ref==="uqwmmlsjhuhgdqbyrkux" || process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://"+ref+".supabase.co")return null;
 if(process.env.NODE_ENV==="development" && !process.env.VERCEL && process.env.BM_LOCAL_QA==="1")return "http://localhost:3000";
 if(process.env.VERCEL_ENV!=="preview")return null;
 const host="binamenu-git-p0-manual-subscription-bina-lab.vercel.app";
 return process.env.VERCEL_BRANCH_URL===host?"https://"+host:null;
}
export function simulatePreview(){
 return process.env.VERCEL_ENV==="preview" && !qaOrigin();
}
