// Original SVG scenery. Interactive objects are positioned over this 900 × 1000 stage.
const defs=`<defs>
  <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#243f47"/><stop offset="1" stop-color="#bea66b"/></linearGradient>
  <linearGradient id="night" x2="0" y2="1"><stop stop-color="#152c3b"/><stop offset="1" stop-color="#4b7473"/></linearGradient>
  <linearGradient id="stone" x2="1" y2="1"><stop stop-color="#9da58c"/><stop offset="1" stop-color="#4e6c62"/></linearGradient>
  <radialGradient id="halo"><stop stop-color="#fcdf9a" stop-opacity=".65"/><stop offset="1" stop-color="#fcdf9a" stop-opacity="0"/></radialGradient>
  <linearGradient id="portal" x2="0" y2="1"><stop stop-color="#f8ecc2"/><stop offset="1" stop-color="#c3d6a1"/></linearGradient>
  <linearGradient id="slime" x2=".8" y2="1"><stop stop-color="#a6dad2"/><stop offset="1" stop-color="#458f96"/></linearGradient>
  <pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse"><path d="m0 9 9-9" stroke="#1c3c39" stroke-width="1" opacity=".1"/></pattern>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".64" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
  <symbol id="pine" viewBox="0 0 160 360"><path d="M74 350 72 85h16l-2 265" fill="#1d3934"/><path d="m80 0-52 99h25L9 180h35L0 268h160l-44-88h35l-44-81h25Z" fill="currentColor"/><path d="m79 38-16 205M38 171l40 14m1-57 35-8M24 244l55 10" fill="none" stroke="#b4c598" stroke-width="3" opacity=".1"/></symbol>
  <symbol id="fern" viewBox="0 0 110 100"><path d="M54 100Q49 35 8 14m47 82Q76 44 102 40M53 79Q39 43 14 42M56 64Q72 20 91 9" fill="none" stroke="currentColor" stroke-width="5"/><path d="m12 14 20 0-8 15m-8 12 22 0-10 15m63-46-1 22-15-7m26 15-11 19-11-13" fill="currentColor"/></symbol>
  <symbol id="rock" viewBox="0 0 160 90"><path d="m0 72 22-48 56-24 64 21 18 58-100 11Z" fill="currentColor"/><path d="m22 24 49 10 7-34m-7 34 71-13M71 34 60 90" fill="none" stroke="#d1d9b3" opacity=".2" stroke-width="3"/></symbol>
</defs>`;
const back=(night=false)=>`<path fill="url(#${night?'night':'sky'})" d="M0 0h900v1000H0z"/>
  <circle cx="655" cy="201" r="145" fill="url(#halo)"/><circle cx="655" cy="201" r="64" fill="#f5db9b"/>
  <path d="m0 409 123-112 100 48 187-172 205 184 141-85 144 96v390H0Z" fill="#5d7c75" opacity=".5"/>
  <path d="m0 475 165-107 136 61 141-84 175 105 111-90 172 91v346H0Z" fill="#3b6159"/>
  <g color="#2c5148"><use href="#pine" x="-35" y="210" width="200" height="440"/><use href="#pine" x="90" y="275" width="160" height="360"/><use href="#pine" x="700" y="220" width="200" height="450"/><use href="#pine" x="610" y="290" width="140" height="350"/></g>
  <path d="M0 727q200-98 435-57 251-57 465 37v293H0Z" fill="#415f47"/>
  <path d="M370 667q81 79-111 333h449Q465 805 504 665Z" fill="#a49b70"/>
  <path d="M384 708q-15 134-82 253m187-219q-4 107 132 225" stroke="#ddd3a0" stroke-width="5" fill="none" opacity=".3"/>
  <g fill="#d4c58d" opacity=".6"><ellipse cx="418" cy="796" rx="15" ry="4"/><ellipse cx="453" cy="868" rx="23" ry="5"/><ellipse cx="391" cy="933" rx="18" ry="5"/></g>`;
const foreground=`<g class="world-foreground"><g color="#1c4035"><use href="#fern" x="-10" y="845" width="200" height="160"/><use href="#fern" x="730" y="800" width="200" height="200"/></g><g color="#446448"><use href="#fern" x="70" y="920" width="150" height="100"/><use href="#fern" x="660" y="930" width="140" height="100"/></g><path d="M-20 0h72l34 461L60 704H0Z" fill="#1c3732"/><path d="M900 0h-72l-14 421 27 295h59Z" fill="#1c3732"/><path d="m31 199 108-99M855 250l-96-116" stroke="#1c3732" stroke-width="30"/><g fill="#294c3b"><ellipse cx="40" cy="35" rx="215" ry="66"/><ellipse cx="810" cy="20" rx="220" ry="75"/></g></g>`;
const ruins=`${back()}<ellipse cx="438" cy="721" rx="222" ry="30" fill="#153a32" opacity=".5"/>
  <path d="M270 700V388q0-153 170-153t170 153v312" fill="#374e43" stroke="#263d35" stroke-width="18"/>
  <path class="ruins-door" d="M330 700V401q0-101 110-101t110 101v299Z" fill="#203e38"/>
  <path class="portal-light" d="M330 700V401q0-101 110-101t110 101v299Z" fill="url(#portal)" opacity="0"/>
  <path d="M240 398 260 324 302 260 365 223 438 214 515 227 580 270 623 337 639 403 590 411 574 354 536 308 488 282 438 275 387 285 345 309 315 351 304 411Z" fill="url(#stone)" stroke="#304d42" stroke-width="7"/>
  <g stroke="#314f44" stroke-width="6"><path d="m302 260 43 49m20-86 22 62m51-71v61m77-48-27 55m92-12-44 38m87 29-49 17"/><path d="M244 407h68v294h-81Z" fill="url(#stone)"/><path d="M573 408h68l13 293h-81Z" fill="url(#stone)"/><path d="m242 468 70 4m-75 66 75 1m-78 68 78 1m261-139 72 2m-72 68h75m-75 68 78-1"/></g>
  <path d="m266 428-14 258m342-261 21 258m-349 6h-24m356 0h30" stroke="#d2d5ad" stroke-width="5" fill="none" opacity=".4"/>
  <g class="ruin-vines"><path d="M293 249q-50 75-29 138t-19 128q-37 42-1 82m44-238q15 55-16 99" stroke="#71985d" stroke-width="12" fill="none"/>
  <g fill="#8da967"><ellipse cx="266" cy="325" rx="14" ry="28" transform="rotate(-30 266 325)"/><ellipse cx="274" cy="397" rx="14" ry="28" transform="rotate(30 274 397)"/><ellipse cx="241" cy="503" rx="14" ry="26" transform="rotate(-35 241 503)"/><ellipse cx="255" cy="562" rx="14" ry="26" transform="rotate(45 255 562)"/></g></g>
  <g transform="translate(656 560) rotate(8)"><path d="M0 148V33Q0-8 51-8t51 41v115Z" fill="#667e65" stroke="#2f4f42" stroke-width="7"/><path d="M13 136V36Q13 7 51 7t38 29" stroke="#b9c8a1" stroke-width="4" fill="none"/><g class="tablet-runes" fill="none" stroke="#c7d6a3" stroke-width="5" stroke-linecap="round"><path d="m36 42 13 15 14-15m-27 30h27M35 90l14 14 16-14m-28 31h26"/></g></g>
  <g color="#70826a"><use href="#rock" x="140" y="683" width="128" height="62"/><use href="#rock" x="540" y="720" width="75" height="37"/></g>${foreground}`;
const cave=`${back(true)}<path d="M0 0h900v739l-123-16-48-83-12-184-50-118-90-68-123-24-132 37-82 86-30 113-17 186-58 77L0 791Z" fill="#253d40"/>
  <path d="m0 0 173 127-53 90 56 81-85 143 57 99-65 201M900 0 770 141l40 106-70 119 52 143-59 124 40 90M173 127l155 43 126 76m123 24 89-104 104-25" fill="none" stroke="#49605a" stroke-width="13"/>
  <path d="m197 0 34 187 49-95 26 104L365 0m219 0 29 154 40-68 27 92L731 0" fill="#344d4b"/>
  <ellipse class="cave-light" cx="462" cy="594" rx="182" ry="225" fill="url(#halo)" opacity=".12"/>
  <path d="m261 1000 142-251 63-138 19 140 163 249Z" fill="#719087" opacity=".22"/>
  <g class="cave-monster"><ellipse cx="457" cy="750" rx="125" ry="25" fill="#0b2b30" opacity=".5"/><path d="M341 704q-4-155 116-157 113 3 119 157l-19 38-37 13-36-10-34 14-39-15-37 8-28-14Z" fill="url(#slime)" stroke="#234e57" stroke-width="8"/><path d="M365 653q13-65 66-73" fill="none" stroke="#d7f1df" stroke-width="12" stroke-linecap="round" opacity=".55"/><ellipse cx="416" cy="669" rx="10" ry="16" fill="#234a50"/><ellipse cx="490" cy="669" rx="10" ry="16" fill="#234a50"/><path class="monster-mouth" d="M440 697q17 15 31 0" fill="none" stroke="#234a50" stroke-width="7" stroke-linecap="round"/><g fill="#dc9d92" opacity=".8"><ellipse cx="390" cy="697" rx="15" ry="7"/><ellipse cx="517" cy="697" rx="15" ry="7"/></g></g>
  <g fill="#77b7b5" stroke="#28545a" stroke-width="5"><path d="m716 684-7-91 30-40 33 66-15 65Z"/><path d="m750 696 26-107 32 5 16 108Z"/><path d="m688 699-23-46 25-31 27 76Z"/></g><path d="m739 553-9 122m46-86 7 104" stroke="#c5e7d7" stroke-width="4"/><ellipse cx="750" cy="677" rx="112" ry="105" fill="url(#halo)" opacity=".35"/>
  <g color="#3d5a54"><use href="#rock" x="68" y="740" width="140" height="75"/><use href="#rock" x="665" y="760" width="130" height="64"/></g>${foreground}`;
const altar=`${back(true)}<circle cx="461" cy="482" r="202" fill="url(#halo)" opacity=".45"/>
  <path d="M227 638q231-67 466 0l-11 135q-205 72-446-2Z" fill="#4c6e59" stroke="#2b4c3d" stroke-width="8"/><ellipse cx="460" cy="637" rx="234" ry="64" fill="#a9b391" stroke="#3c5e47" stroke-width="8"/><ellipse cx="460" cy="633" rx="180" ry="42" fill="none" stroke="#d1d4ab" stroke-width="4"/><path d="m271 683 29 21m324-17-23 26m-148-26v43m-88-40-13 35m180-36 16 34" stroke="#bcc69c" stroke-width="5"/>
  <g class="forest-spirit"><path d="M457 328q-35 47-55 65-59 26-53 91 10 91 105 106 102-18 108-106 6-65-53-91Z" fill="#dde4b6" stroke="#7caa91" stroke-width="6"/><path d="M449 354q-17 50-56 82-20 32-13 57" stroke="#faf1cf" stroke-width="10" fill="none" stroke-linecap="round"/><ellipse cx="418" cy="474" rx="7" ry="12" fill="#386756"/><ellipse cx="495" cy="474" rx="7" ry="12" fill="#386756"/><path d="M440 501q17 14 32 0" fill="none" stroke="#386756" stroke-width="5" stroke-linecap="round"/><path d="m372 440-37-31m207 32 42-35" stroke="#c1d7a8" stroke-width="15" stroke-linecap="round"/><g fill="#e7edb7"><circle cx="322" cy="372" r="5"/><circle cx="581" cy="343" r="6"/><circle cx="590" cy="520" r="4"/><circle cx="318" cy="533" r="4"/></g></g>
  <g transform="translate(685 746) rotate(12)"><path d="m0 0 93-10 12 116-98 9Z" fill="#cfb278" stroke="#544f3e" stroke-width="6"/><path d="m13 10 64-7 10 64-66 8Z" fill="#dce0b3"/><path d="m28 58 14-27 12 15 10-10 14 21" fill="#6c8b6a"/><path d="m28 92 46-4" stroke="#857351" stroke-width="4"/></g>
  <g class="altar-fireflies" fill="#e9dda2"><circle cx="230" cy="511" r="4"/><circle cx="673" cy="447" r="6"/><circle cx="610" cy="268" r="3"/><circle cx="289" cy="680" r="4"/><circle cx="559" cy="558" r="3"/></g>${foreground}`;
const camp=`${back()}<path class="camp-tent" d="m220 671 223-316 221 317Z" fill="#c3a46b" stroke="#3e5140" stroke-width="8"/><path d="m443 355-53 319h171Z" fill="#92784f"/><path d="m443 463-53 211h116Z" fill="#364c3c"/><path d="m220 672-34 42m478-41 34 42m-254-359v-26" stroke="#524e38" stroke-width="8" stroke-linecap="round"/>
  <g transform="translate(645 642)"><rect x="0" y="0" width="73" height="91" rx="25" fill="#6b7d4e" stroke="#334738" stroke-width="6"/><path d="M13 16q24-11 47 0v22H13Z" fill="#a3ae76"/><path d="M12 62h48m-33-5v12" stroke="#c2c595" stroke-width="5"/><path d="M20 0v-16h33V0" stroke="#334738" stroke-width="8" fill="none"/></g>
  <g class="camp-fire" transform="translate(448 808)"><ellipse cy="27" rx="98" ry="24" fill="#2c4231" opacity=".4"/><path d="m-52 31 95-23m-88-2 83 30" stroke="#6c5739" stroke-width="18" stroke-linecap="round"/><path class="camp-flame" d="M-28 12q-30-34 10-62 3 27 18 6 23-31 12-70 63 59 43 97-14 43-51 29Z" fill="#dca65d"/><path d="M-9 15q-10-20 9-44 4 15 13 9 25 39-8 42Z" fill="#f9dc9d"/></g>${foreground}`;
export function worldArt(kind='camp'){
    const isCamp=kind==='camp',height=isCamp?1290:1000;
    const ground=isCamp?'<path d="M0 999h900v291H0Z" fill="#415f47"/><path d="m259 999-84 291h628l-95-291Z" fill="#a49b70"/>':'';
    return `<svg class="world-svg${isCamp?' camp-art':''}" viewBox="0 ${isCamp?290:0} 900 1000" preserveAspectRatio="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${defs}${ground}${({ruins,cave,altar,camp})[kind]||camp}<path d="M0 0h900v${height}H0z" fill="url(#hatch)" opacity=".35"/><path d="M0 0h900v${height}H0z" filter="url(#grain)" opacity=".045"/></svg><span class="world-moon" aria-hidden="true"></span>`;
}
