"use client";
import { useState } from "react";
export default function PasswordField(){
  const [visible,setVisible]=useState(false);
  return <div className="mb-5 text-sm font-medium">
    <label htmlFor="pass">Kata laluan</label>
    <div className="pass-wrap">
      <input id="pass" name="password" type={visible?"text":"password"} required autoComplete="current-password" className="input" />
      <button type="button" aria-controls="pass" onClick={()=>setVisible(v=>!v)}>{visible?"Sembunyi":"Tunjuk"}</button>
    </div>
  </div>;
}
