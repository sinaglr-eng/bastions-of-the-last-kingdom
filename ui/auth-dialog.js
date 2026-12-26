import {chronicleArt} from './chronicle-art.js';
import {siteUrl} from '../game/site-url.js';

export function providerButtons(options={}){
 const enabled=options.providers?.includes('google');
 return `<div class="menu-social"><button type="button" data-provider="google" aria-label="Continue with Google" ${enabled?'':'disabled'}><img class="provider-logo" src="${siteUrl('assets/ui/war-table/auth/google.webp')}" alt="" width="24" height="24"><span>Google</span>${enabled?'':'<small>Coming soon</small>'}</button></div>`;
}
export function authDialogMarkup(page,options={},mailMode='disabled'){
 const stages={
  'sign-in':['Sign In','Return to your command.','gate','Sign In'],
  register:['Create Account','Forge your legacy in the Alliance.','scene-8','Create Account'],
  'verify-email':['Check your email','Open the verification link in '+(mailMode==='local'?'the local test mailbox.':'your inbox.'),'scene-9','Back to sign in'],
  'reset-request':['Forgot your password?','We’ll send you a link to reset your password.','hourglass','Send reset link'],
  'change-password':['Change password','Choose a new password and confirm with your current password.','scene-11','Change password'],
  'reset-password':['Choose a new password','Use a new password for your game account.','scene-11','Save password']
 };
 const [title,intro,art,submit]=stages[page];
 const register=page==='register',signIn=page==='sign-in',verify=page==='verify-email',change=page==='change-password',reset=page==='reset-password'||change;
 const field=(label,name,type,auto,limits,icon)=>`<div class="rc-field"><img src="${chronicleArt(icon.replace('field-','line-'))}" alt=""><span>${label}</span><input name="${name}" type="${type}" aria-label="${label}" autocomplete="${auto}" placeholder="${label}" ${limits} required>${type==='password'?`<button type="button" class="rc-show-password" data-reveal-field="${name}" aria-label="Show ${label.toLowerCase()}" aria-pressed="false"><img src="${chronicleArt('line-eye')}" alt=""></button>`:''}</div>`;
 const enabled=!!options.emailPassword||reset;
 const close='<button class="auth-close" type="button" data-auth-close aria-label="Close account dialog">×</button>';
 return `<div class="auth-layout rc-auth" data-auth-view="${page}"><div class="rc-auth-art"><img src="${chronicleArt(art)}" alt=""></div>${close}<section class="auth-panel"><div class="rc-rule" aria-hidden="true"></div><h2 id="auth-title" tabindex="-1">${title}</h2><p class="auth-subtitle">${intro}</p>
 ${verify?'<button class="menu-primary auth-submit" type="button" data-nav="sign-in">Back to sign in</button>':`<form class="menu-form auth-form" data-form="${page}"><fieldset ${enabled?'':'disabled'}>
 ${reset?'':field('Email address','email','email','email','maxlength="254"',signIn?'field-user':'field-mail')}
 ${register?field('Player name','name','text','nickname','maxlength="24"','field-user'):''}
 ${page==='reset-request'?'':field(reset?'New password':'Password','password','password',signIn?'current-password':'new-password','minlength="10" maxlength="128"','field-lock')}
 ${register||reset?field('Confirm password','confirmPassword','password','new-password','minlength="10" maxlength="128"','field-lock')+'<small>Use at least 10 characters.</small>':''}
 ${change?field('Current password','currentPassword','password','current-password','','field-key'):''}
 ${register?`<label class="rc-check rc-agreement"><input type="checkbox" name="agreement" required><span>I agree to the <a href="${siteUrl('terms.html')}" target="_blank" rel="noopener">Terms of Service</a> and acknowledge the <a href="${siteUrl('privacy.html')}" target="_blank" rel="noopener">Privacy Policy</a>.</span></label>`:''}
 ${signIn?'<div class="rc-auth-options"><label class="rc-check"><input type="checkbox" name="rememberMe" checked>Remember me</label><button type="button" class="auth-text" data-nav="reset-request">Forgot password?</button></div>':''}
 <button class="menu-primary auth-submit" type="submit"><img class="rc-inline-icon" src="${chronicleArt(register?'line-quill-light':reset?'line-lock-light':signIn?'line-gate-light':'line-key-light')}" alt="">${submit}</button></fieldset></form>`}
 ${!enabled&&!verify?'<p role="note">Email sign-in is currently unavailable.</p>':''}
 ${signIn&&options.providers?.includes('google')?`<div class="auth-divider">or continue with</div>${providerButtons(options)}`:''}
 ${register||signIn?`<p class="rc-auth-switch">${signIn?'Don’t have an account?':'Already have an account?'} <button type="button" class="auth-text" data-nav="${signIn?'register':'sign-in'}">${signIn?'Create account':'Sign in'}</button></p>`:''}
 <p class="auth-status" role="status" aria-live="polite" data-menu-status></p>${mailMode==='local'?'<small>Local test mailbox: no email is sent externally.</small>':''}
 </section></div>`;
}
