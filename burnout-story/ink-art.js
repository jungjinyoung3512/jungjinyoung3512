/* ══════════════════════════════════════════════════════════════════════════
   『오늘도 버티는 나의 하루』 — 미니멀 잉크 씬 일러스트 (100% 자체 제작 SVG)
   · 따뜻한 갤러리 코튼지(#fcfbf8) + 검은 펜 잉크 선(#222224)
   · 포인트: 세이지 그린(#70a286) · 따뜻한 스탠드 옐로(#f8e080) · 코랄(#ce6248)
   · 6개의 오리지널 장면: rest(쉼,) · hold(놓아버려) · morning(또 왔다)
     · collapse(나… 어떡하지?) · jump(탈출 점프) · dusk(퇴근)
   · 외부 이미지·외부 작품 픽셀 0 — 모든 선과 형태는 이 파일에서 직접 그렸습니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  var INK = "#222224";
  var SAGE = "#70a286";
  var LAMP = "#f8e080";
  var CORAL = "#ce6248";
  var PAPER = "#fcfbf8";
  var CREAM = "#fffdf9";
  var HAND = "'Nanum Pen Script','Noto Serif KR',serif";

  var uid = 0;

  function hand(text, x, y, size, rot, anchor) {
    return '<text x="' + x + '" y="' + y + '" font-family="' + HAND + '" font-size="' + size +
      '" fill="' + INK + '" text-anchor="' + (anchor || "start") + '"' +
      (rot ? ' transform="rotate(' + rot + ' ' + x + ' ' + y + ')"' : '') +
      ' letter-spacing="1">' + text + '</text>';
  }

  /* ── 1. 쉼, — 인트로 · 엔딩(집에서) ─────────────────────────────── */
  function sceneRest(p) {
    var coat = "M 304 250 C 290 264 283 302 286 352 Q 330 357 373 352 C 376 310 367 270 356 250 Z";
    var hatch = "";
    for (var hx = 276; hx < 390; hx += 9) {
      hatch += '<path d="M ' + hx + ' 356 L ' + (hx + 28) + ' 246"/>';
    }
    return '' +
      '<rect width="800" height="480" fill="' + PAPER + '"/>' +
      /* lamp light halo */
      '<circle cx="550" cy="236" r="96" fill="' + LAMP + '" opacity=".24"/>' +
      '<circle cx="550" cy="236" r="58" fill="' + LAMP + '" opacity=".30"/>' +
      /* cord + shade + rays */
      '<g fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M 557 0 C 552 58 546 116 549 165"/>' +
        '<path d="M 480 222 C 488 194 520 178 550 178 C 580 178 612 194 620 222 Z" fill="' + SAGE + '"/>' +
        '<path d="M 512 187 C 507 198 504 210 503 221" stroke-width="2"/>' +
        '<path d="M 532 180 C 529 192 528 208 528 222" stroke-width="2"/>' +
        '<path d="M 551 178 L 551 222" stroke-width="2"/>' +
        '<path d="M 570 180 C 573 192 574 208 574 222" stroke-width="2"/>' +
        '<path d="M 589 187 C 594 198 597 210 598 221" stroke-width="2"/>' +
        '<path d="M 478 222 Q 550 226 622 222" stroke-width="3.8"/>' +
        '<path d="M 528 250 L 517 266" stroke-width="2.6"/>' +
        '<path d="M 541 257 L 536 275" stroke-width="2.6"/>' +
        '<path d="M 560 257 L 565 275" stroke-width="2.6"/>' +
        '<path d="M 573 250 L 584 266" stroke-width="2.6"/>' +
      '</g>' +
      '<rect x="542" y="163" width="13" height="17" rx="2" fill="' + INK + '"/>' +
      '<circle cx="550" cy="233" r="13.5" fill="' + LAMP + '" stroke="' + INK + '" stroke-width="3"/>' +
      /* tiny dust sparks by the light */
      '<circle cx="498" cy="288" r="2.4" fill="' + SAGE + '" opacity=".65"/>' +
      '<circle cx="606" cy="292" r="2" fill="' + SAGE + '" opacity=".55"/>' +
      '<circle cx="588" cy="306" r="1.6" fill="' + SAGE + '" opacity=".5"/>' +
      /* long soft floor shadow */
      '<path d="M 296 444 C 392 438 500 440 606 454 C 500 454 388 454 294 451 Z" fill="' + INK + '" opacity=".10"/>' +
      /* person */
      '<g fill="none" stroke="' + INK + '" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">' +
        /* legs */
        '<path d="M 313 352 C 316 382 318 408 318 432"/>' +
        '<path d="M 350 352 C 351 382 352 408 352 432"/>' +
        /* shoes */
        '<path d="M 317 432 C 310 436 311 443 321 443 L 341 443 C 350 443 351 434 343 432 Z" fill="' + CREAM + '"/>' +
        '<path d="M 351 432 C 344 436 345 443 355 443 L 376 443 C 385 443 386 434 377 432 Z" fill="' + CREAM + '"/>' +
        /* coat silhouette */
        '<path d="' + coat + '" fill="' + INK + '" fill-opacity=".14" stroke="none"/>' +
      '</g>' +
      '<g clip-path="url(#' + p + 'coat)" fill="none" stroke="' + INK + '" stroke-width="1.3" opacity=".40" stroke-linecap="round">' + hatch + '</g>' +
      '<defs><clipPath id="' + p + 'coat"><path d="' + coat + '"/></clipPath></defs>' +
      '<g fill="none" stroke="' + INK + '" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="' + coat + '"/>' +
        /* arm inside coat */
        '<path d="M 341 258 C 334 284 333 304 339 320" stroke-width="2.4"/>' +
        '<path d="M 339 320 C 334 326 340 331 347 326" stroke-width="2.4"/>' +
        /* neck */
        '<path d="M 324 236 L 323 250"/><path d="M 340 236 L 341 250"/>' +
      '</g>' +
      /* head + hair */
      '<path d="M 305 206 C 299 186 314 173 334 176 C 351 179 359 196 355 215 C 352 231 341 241 325 241 C 311 241 304 228 305 206 Z" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="3.1"/>' +
      '<path d="M 303 216 C 296 194 314 171 337 175 C 352 178 361 191 359 206 C 350 193 334 188 320 193 C 312 196 307 204 303 216 Z" fill="' + INK + '"/>' +
      '<path d="M 308 230 C 300 240 297 252 303 260 C 307 264 313 262 315 256" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="2.6"/>' +
      '<path d="M 345 210 C 348 212 348 215 344 216" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' +
      /* caption */
      hand("쉼,", 246, 128, 64, -5);
  }

  /* ── 2. 놓아버려 — 1단계 출근 / 하루의 팽팽한 실 ───────────────── */
  function sceneHold(p) {
    var coat = "M 455 292 C 447 312 444 336 447 358 L 516 358 C 518 334 514 310 505 292 Z";
    var hatch = "";
    for (var hx = 436; hx < 530; hx += 9) {
      hatch += '<path d="M ' + hx + ' 362 L ' + (hx + 24) + ' 288"/>';
    }
    return '' +
      '<rect width="800" height="480" fill="' + PAPER + '"/>' +
      '<defs>' +
        '<linearGradient id="' + p + 'line" gradientUnits="userSpaceOnUse" x1="128" y1="-6" x2="454" y2="286">' +
          '<stop offset="0" stop-color="' + INK + '" stop-opacity=".10"/>' +
          '<stop offset=".42" stop-color="' + INK + '" stop-opacity=".55"/>' +
          '<stop offset="1" stop-color="' + INK + '" stop-opacity="1"/>' +
        '</linearGradient>' +
        '<clipPath id="' + p + 'coat"><path d="' + coat + '"/></clipPath>' +
      '</defs>' +
      /* pale morning sun + tiny birds in the open sky */
      '<circle cx="672" cy="96" r="40" fill="' + LAMP + '" opacity=".55"/>' +
      '<g fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round">' +
        '<path d="M 598 124 q 9 -8 18 0 q 9 -8 18 0"/>' +
        '<path d="M 656 158 q 7 -6 14 0 q 7 -6 14 0"/>' +
      '</g>' +
      /* the single taut line fading into the sky */
      '<path d="M 128 -6 C 226 96 336 196 452 286" fill="none" stroke="url(#' + p + 'line)" stroke-width="3.2" stroke-linecap="round"/>' +
      /* ground shadow */
      '<ellipse cx="486" cy="441" rx="62" ry="6.5" fill="' + INK + '" opacity=".10"/>' +
      /* legs, shoes */
      '<g fill="none" stroke="' + INK + '" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M 469 395 C 466 408 465 419 464 430"/>' +
        '<path d="M 495 395 C 496 408 497 419 498 430"/>' +
        '<path d="M 463 430 C 456 434 457 441 467 441 L 483 441 C 491 441 491 433 484 430 Z" fill="' + CREAM + '"/>' +
        '<path d="M 497 430 C 490 434 491 441 501 441 L 519 441 C 527 441 527 433 520 430 Z" fill="' + CREAM + '"/>' +
        /* skirt */
        '<path d="M 447 358 L 441 394 Q 483 399 526 394 L 516 358 Z" fill="' + CREAM + '"/>' +
      '</g>' +
      /* coat fill + hatch */
      '<path d="' + coat + '" fill="' + INK + '" fill-opacity=".15" stroke="none"/>' +
      '<g clip-path="url(#' + p + 'coat)" fill="none" stroke="' + INK + '" stroke-width="1.3" opacity=".42" stroke-linecap="round">' + hatch + '</g>' +
      '<path d="' + coat + '" fill="none" stroke="' + INK + '" stroke-width="3.1" stroke-linejoin="round"/>' +
      /* scarf — fluttering coral ribbon */
      '<path d="M 477 290 C 520 286 556 262 606 260 C 632 259 650 247 668 238 L 663 260 C 642 271 624 277 604 280 C 560 285 530 298 496 301 Z" fill="' + CORAL + '" stroke="' + INK + '" stroke-width="2.8" stroke-linejoin="round"/>' +
      '<path d="M 490 297 C 536 292 570 280 612 276" fill="none" stroke="' + INK + '" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>' +
      '<path d="M 470 291 C 482 296 493 297 501 296 L 498 305 C 486 307 473 304 465 299 Z" fill="' + CORAL + '" stroke="' + INK + '" stroke-width="2.8" stroke-linejoin="round"/>' +
      /* arms + hands holding the line */
      '<g fill="none" stroke="' + INK + '" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M 462 303 C 451 299 445 293 452 286"/>' +
        '<path d="M 500 302 C 483 296 466 291 458 286"/>' +
        '<circle cx="451" cy="284" r="6.5" fill="' + CREAM + '"/>' +
      '</g>' +
      /* head + hair */
      '<path d="M 483 268 C 482 251 494 241 508 246 C 518 251 521 264 518 278 C 515 288 505 293 496 291 C 487 289 483 280 483 268 Z" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="3.1"/>' +
      '<path d="M 470 264 C 471 243 489 232 506 240 C 520 247 523 265 520 291 C 518 305 511 312 505 302 C 507 288 505 277 497 272 C 488 267 478 268 470 264 Z" fill="' + INK + '"/>' +
      '<path d="M 509 268 L 515 268" stroke="' + INK + '" stroke-width="2.3" stroke-linecap="round" fill="none"/>' +
      '<path d="M 505 278 q 4 3 8 0" stroke="' + INK + '" stroke-width="2" stroke-linecap="round" fill="none"/>' +
      /* caption */
      hand("놓아버려", 400, 458, 52, -1, "middle");
  }

  /* ── 3. 또 왔다 — 2단계 오전 위기 ──────────────────────────────── */
  function sceneMorning(p) {
    var sheets = "";
    /* low pile left */
    sheets += '<path d="M 150 386 L 154 340 L 248 344 L 246 386 Z" fill="' + CREAM + '"/>';
    sheets += '<path d="M 146 352 L 152 338 L 252 340 L 250 354 Z" fill="' + CREAM + '"/>';
    sheets += '<path d="M 158 368 L 236 372 M 160 378 L 226 380" stroke-width="2" opacity=".5"/>';
    /* tall pile center */
    sheets += '<path d="M 262 386 L 268 282 L 300 292 L 420 286 L 424 386 Z" fill="' + CREAM + '"/>';
    sheets += '<path d="M 268 282 L 280 270 L 402 276 L 420 286 Z" fill="' + CREAM + '"/>';
    sheets += '<path d="M 300 292 L 312 280 L 428 278 L 420 286 Z" fill="' + CREAM + '"/>';
    sheets += '<path d="M 272 310 L 414 312 M 272 326 L 405 328 M 272 342 L 414 344 M 272 358 L 396 360" stroke-width="2" opacity=".45"/>';
    sheets += '<path d="M 396 286 L 420 286 L 424 320" stroke-width="2" opacity=".5"/>';
    return '' +
      '<rect width="800" height="480" fill="' + PAPER + '"/>' +
      /* desk top + front */
      '<g fill="none" stroke="' + INK + '" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M 96 386 Q 400 382 704 386 L 704 400 Q 400 404 96 400 Z" fill="' + CREAM + '"/>' +
        '<path d="M 130 402 L 126 448 M 670 402 L 674 448"/>' +
      '</g>' +
      /* paper piles */
      '<g fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + sheets + '</g>' +
      /* stressed eyes peeking behind the pile */
      '<circle cx="345" cy="238" r="29" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="3.1"/>' +
      '<path d="M 318 234 C 318 214 332 204 348 206 C 364 208 376 220 375 238 C 366 226 352 221 338 224 C 330 226 323 230 318 234 Z" fill="' + INK + '"/>' +
      '<circle cx="337" cy="243" r="3.6" fill="' + INK + '"/><circle cx="355" cy="243" r="3.6" fill="' + INK + '"/>' +
      '<path d="M 341 256 Q 346 252 351 256" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<g fill="' + CREAM + '" stroke="' + INK + '" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M 300 286 q -11 -4 -9 8 q 2 9 12 6 Z"/>' +
        '<path d="M 390 286 q 11 -4 9 8 q -2 9 -12 6 Z"/>' +
      '</g>' +
      /* sticky note */
      '<path d="M 428 286 L 466 280 L 470 318 L 432 324 Z" fill="' + LAMP + '" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="M 438 296 L 460 293 M 440 307 L 462 304" stroke="' + INK + '" stroke-width="2" opacity=".55" fill="none" stroke-linecap="round"/>' +
      /* shouting, vibrating phone */
      '<g transform="rotate(-7 520 344)">' +
        '<rect x="486" y="296" width="66" height="104" rx="12" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="3.1"/>' +
        '<rect x="496" y="312" width="46" height="58" rx="5" fill="' + INK + '" fill-opacity=".88" stroke="none"/>' +
        '<path d="M 504 330 L 534 330 M 504 342 L 526 342 M 504 354 L 518 354" stroke="' + PAPER + '" stroke-width="2.6" stroke-linecap="round"/>' +
        '<circle cx="519" cy="387" r="4" fill="none" stroke="' + INK + '" stroke-width="2.2"/>' +
      '</g>' +
      '<g fill="none" stroke="' + CORAL + '" stroke-width="3" stroke-linecap="round">' +
        '<path d="M 474 320 q -14 14 0 30"/><path d="M 462 308 q -24 24 0 54"/>' +
        '<path d="M 572 322 q 14 14 0 30"/><path d="M 584 310 q 24 24 0 54"/>' +
      '</g>' +
      /* steaming mug */
      '<g fill="none" stroke="' + INK + '" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M 602 330 L 606 386 L 656 386 L 660 330 Z" fill="' + SAGE + '"/>' +
        '<path d="M 658 344 q 26 -4 24 16 q -3 18 -24 12"/>' +
        '<path d="M 618 320 q -8 -12 2 -22 q 8 -9 0 -20" stroke-width="2.4" opacity=".75"/>' +
        '<path d="M 634 320 q -8 -12 2 -22 q 8 -9 0 -20" stroke-width="2.4" opacity=".75"/>' +
        '<path d="M 650 320 q -8 -12 2 -22 q 8 -9 0 -20" stroke-width="2.4" opacity=".75"/>' +
      '</g>' +
      /* caption */
      hand("또 왔다,", 112, 118, 62, -5);
  }

  /* ── 4. 나… 어떡하지? — 3단계 점심 ──────────────────────────────── */
  function sceneCollapse(p) {
    return '' +
      '<rect width="800" height="480" fill="' + PAPER + '"/>' +
      /* crisp single horizon line */
      '<path d="M 0 306 C 120 303 250 309 400 305 C 560 301 690 309 800 305" fill="none" stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round"/>' +
      /* tiny sigh marks */
      '<g fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" opacity=".6">' +
        '<path d="M 250 258 q 8 6 16 0"/><path d="M 272 246 q 6 5 12 0"/>' +
      '</g>' +
      /* person face-down */
      '<g stroke="' + INK + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
        /* outstretched arm */
        '<path d="M 334 304 C 302 306 272 310 246 316 L 246 326 C 276 324 306 320 336 320 Z" fill="' + CREAM + '"/>' +
        '<path d="M 246 316 l -16 2 M 246 322 l -15 6 M 246 326 l -14 1" fill="none" stroke-width="2.4"/>' +
        /* shirt torso */
        '<path d="M 328 292 C 368 283 428 284 472 291 L 472 318 C 426 321 368 320 328 312 Z" fill="' + CREAM + '"/>' +
        '<path d="M 356 296 q 16 10 32 2" fill="none" stroke-width="2.2" opacity=".7"/>' +
        /* head (face resting on the line) */
        '<path d="M 286 306 C 280 292 290 282 304 283 C 316 284 324 294 323 306 C 321 315 312 319 300 318 C 291 317 286 313 286 306 Z" fill="' + CREAM + '"/>' +
        '<path d="M 282 304 C 278 288 292 274 310 277 C 323 279 331 289 328 305 C 322 296 312 294 302 297 C 294 299 287 301 282 304 Z" fill="' + INK + '" stroke-width="2.8"/>' +
        /* trousers — solid ink */
        '<path d="M 470 288 C 522 288 572 291 624 298 C 632 300 628 311 614 313 C 562 317 512 318 470 317 Z" fill="' + INK + '"/>' +
        '<path d="M 520 302 C 548 305 584 305 616 302" fill="none" stroke="' + PAPER + '" stroke-width="2.2" opacity=".65"/>' +
        /* shoes */
        '<ellipse cx="640" cy="292" rx="22" ry="9" transform="rotate(-24 640 292)" fill="' + CREAM + '"/>' +
        '<ellipse cx="652" cy="309" rx="22" ry="9" transform="rotate(-20 652 309)" fill="' + CREAM + '"/>' +
      '</g>' +
      /* closed eye */
      '<path d="M 295 301 q 5 3 10 0" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' +
      /* caption */
      hand("나… 어떡하지?", 400, 178, 50, 0, "middle");
  }

  /* ── 5. 탈출 점프 — 4단계 오후 폭발 ───────────────────────────── */
  function sceneJump(p) {
    var zip = "";
    for (var i = 0; i < 4; i++) {
      zip += '<path d="M ' + (170 + i * 22) + ' ' + (118 + i * 26) + ' q 44 -10 ' + (88 + i * 6) + ' -4" stroke-width="2.4" opacity="' + (0.55 - i * 0.09).toFixed(2) + '"/>';
    }
    return '' +
      '<rect width="800" height="480" fill="' + PAPER + '"/>' +
      /* floor line + crumpled paper */
      '<path d="M 46 438 Q 400 434 754 438" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M 108 430 l 40 -14 l 30 10 l -12 16 l -36 2 Z" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="M 136 424 l 14 14 M 154 422 l -8 12" stroke="' + INK + '" stroke-width="1.8" opacity=".55" fill="none"/>' +
      /* whoosh lines behind the leap */
      '<g fill="none" stroke="' + INK + '" stroke-linecap="round">' + zip + '</g>' +
      /* desk */
      '<g fill="none" stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M 236 302 Q 430 298 624 302 L 624 316 Q 430 320 236 316 Z" fill="' + CREAM + '"/>' +
        '<rect x="256" y="316" width="352" height="82" fill="' + CREAM + '"/>' +
        '<path d="M 274 398 L 270 430 M 590 398 L 594 430"/>' +
        '<rect x="392" y="336" width="82" height="44" rx="4"/>' +
        '<path d="M 420 356 L 446 356"/>' +
      '</g>' +
      /* monitor on the desk */
      '<g stroke="' + INK + '" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">' +
        '<rect x="272" y="212" width="122" height="82" rx="7" fill="' + INK + '"/>' +
        '<path d="M 290 236 L 362 236 M 290 250 L 344 250 M 290 264 L 354 264" stroke="' + PAPER + '" stroke-width="2.6" fill="none"/>' +
        '<path d="M 322 294 L 334 302 L 348 302 L 360 294" fill="none"/>' +
        '<path d="M 316 302 L 350 302" fill="none"/>' +
      '</g>' +
      /* flying papers */
      '<g stroke="' + INK + '" stroke-width="2.8" stroke-linejoin="round">' +
        '<path d="M 560 92 l 58 -18 l 22 52 l -56 20 Z" fill="' + CREAM + '"/>' +
        '<path d="M 578 100 l 30 -10 M 584 114 l 20 -6" fill="none" stroke-width="2" opacity=".5"/>' +
        '<path d="M 660 282 l 48 6 l -8 52 l -46 -8 Z" fill="' + CREAM + '"/>' +
        '<path d="M 672 300 l 24 3 M 670 314 l 20 3" fill="none" stroke-width="2" opacity=".5"/>' +
        '<path d="M 64 214 l 42 -10 l 12 44 l -42 10 Z" fill="' + CREAM + '"/>' +
        '<path d="M 78 226 l 20 -5 M 82 238 l 14 -4" fill="none" stroke-width="2" opacity=".5"/>' +
      '</g>' +
      /* the jumping office worker */
      '<g stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">' +
        /* back leg (ink trousers) */
        '<path d="M 452 196 C 418 176 388 156 356 138 L 344 156 C 374 174 402 194 432 214 Z" fill="' + INK + '"/>' +
        '<path d="M 346 146 C 328 136 310 134 298 140 C 292 144 296 154 308 158 C 324 162 340 158 348 154 Z" fill="' + INK + '"/>' +
        /* front leg */
        '<path d="M 430 214 C 404 218 378 224 352 236 L 358 256 C 384 246 412 238 440 232 Z" fill="' + INK + '"/>' +
        '<path d="M 356 240 C 338 244 322 250 314 258 C 310 264 316 272 328 270 C 342 268 356 258 362 250 Z" fill="' + INK + '"/>' +
        /* shirt torso (airborne, leaning forward) */
        '<path d="M 500 138 C 470 142 444 162 420 190 C 410 203 418 222 433 218 C 460 212 488 194 514 172 Z" fill="' + CREAM + '"/>' +
        /* coral tie fluttering */
        '<path d="M 498 162 C 476 178 462 200 452 226 L 468 232 C 478 206 494 186 512 172 Z" fill="' + CORAL + '"/>' +
        /* forward arm reaching out */
        '<path d="M 508 152 C 540 136 572 122 604 116 L 608 130 C 576 140 544 154 516 172" fill="' + CREAM + '"/>' +
        '<circle cx="612" cy="120" r="9" fill="' + CREAM + '"/>' +
        '<path d="M 618 114 l 8 -4 M 620 122 l 8 2" fill="none" stroke-width="2.2"/>' +
        /* other arm swinging back */
        '<path d="M 470 150 C 448 134 428 122 404 116 L 400 130 C 424 140 444 154 462 168" fill="' + CREAM + '"/>' +
        '<circle cx="398" cy="122" r="8" fill="' + CREAM + '"/>' +
      '</g>' +
      /* head */
      '<circle cx="538" cy="122" r="32" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="3.2"/>' +
      '<path d="M 508 118 C 508 96 526 86 546 90 C 562 93 572 106 570 124 C 558 110 540 106 524 112 C 516 115 511 116 508 118 Z" fill="' + INK + '"/>' +
      '<circle cx="528" cy="126" r="3.6" fill="' + INK + '"/><circle cx="550" cy="126" r="3.6" fill="' + INK + '"/>' +
      '<path d="M 532 140 q 7 6 14 0" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>' +
      /* sweat drops */
      '<path d="M 574 92 q 7 10 0 15 q -8 -5 0 -15 Z" fill="' + SAGE + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M 490 92 q 6 8 0 12 q -6 -4 0 -12 Z" fill="' + SAGE + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      /* coffee cup flying off */
      '<g transform="rotate(28 646 196)" stroke="' + INK + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M 622 172 L 626 226 L 668 226 L 672 172 Z" fill="' + SAGE + '"/>' +
        '<path d="M 670 184 q 22 -4 20 14 q -2 15 -20 10" fill="none"/>' +
      '</g>' +
      /* coffee splash — coral pop */
      '<g fill="' + CORAL + '">' +
        '<path d="M 664 168 q 26 -34 58 -22 q -18 22 -44 30 Z"/>' +
        '<circle cx="712" cy="132" r="6"/><circle cx="742" cy="148" r="4.5"/><circle cx="694" cy="112" r="4"/>' +
        '<circle cx="756" cy="118" r="3"/><circle cx="726" cy="100" r="3"/>' +
      '</g>' +
      /* caption */
      hand("탈출 점프", 92, 100, 62, -5);
  }

  /* ── 6. 퇴근, — 5단계 퇴근길 ──────────────────────────────────── */
  function sceneDusk(p) {
    return '' +
      '<rect width="800" height="480" fill="' + PAPER + '"/>' +
      /* warm setting sun (half above horizon) */
      '<circle cx="612" cy="360" r="118" fill="' + LAMP + '" opacity=".30"/>' +
      '<path d="M 536 360 A 76 76 0 0 1 688 360 Z" fill="' + CORAL + '"/>' +
      '<g fill="none" stroke="' + CORAL + '" stroke-width="3" stroke-linecap="round" opacity=".8">' +
        '<path d="M 612 262 L 612 240"/><path d="M 566 278 L 550 262"/><path d="M 658 278 L 674 262"/>' +
      '</g>' +
      /* horizon */
      '<path d="M 0 360 C 130 357 260 363 400 360 C 540 357 670 363 800 360" fill="none" stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round"/>' +
      /* little birds */
      '<g fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round">' +
        '<path d="M 300 140 q 9 -8 18 0 q 9 -8 18 0"/>' +
        '<path d="M 356 174 q 7 -6 14 0 q 7 -6 14 0"/>' +
      '</g>' +
      /* small street lamp on the left */
      '<g fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M 138 360 L 138 196 Q 138 178 158 178 L 186 178"/>' +
        '<path d="M 170 178 q 14 0 20 14 l 4 8 l -40 0 l 4 -8 q 4 -14 12 -14 Z" fill="' + SAGE + '"/>' +
      '</g>' +
      '<circle cx="184" cy="208" r="16" fill="' + LAMP + '" opacity=".75"/>' +
      '<circle cx="184" cy="205" r="6" fill="' + LAMP + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      /* long dusk shadow */
      '<path d="M 262 362 C 340 372 470 390 600 430 C 480 420 340 402 250 372 Z" fill="' + INK + '" opacity=".08"/>' +
      /* walking figure (side, heading right) */
      '<g fill="none" stroke="' + INK + '" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M 324 326 C 332 342 334 354 332 362"/>' +
        '<path d="M 348 326 C 348 342 344 354 338 361"/>' +
        '<path d="M 331 361 C 324 364 324 371 334 371 L 354 371 C 362 371 362 363 354 361 Z" fill="' + CREAM + '"/>' +
        '<path d="M 337 360 C 331 363 331 370 340 370 L 360 370 C 368 370 368 362 360 360 Z" fill="' + CREAM + '"/>' +
        /* coat */
        '<path d="M 322 274 C 310 290 306 312 308 330 Q 336 336 362 330 C 362 310 356 288 346 274 Z" fill="' + INK + '" fill-opacity=".14"/>' +
        '<path d="M 322 274 C 310 290 306 312 308 330 Q 336 336 362 330 C 362 310 356 288 346 274 Z"/>' +
        /* arm + tote bag (sage) */
        '<path d="M 354 284 C 366 298 370 314 368 326"/>' +
        '<path d="M 366 332 q -8 14 2 26" stroke-width="2.6"/>' +
        '<path d="M 358 356 L 384 356 L 380 388 L 360 388 Z" fill="' + SAGE + '"/>' +
        /* neck + head */
        '<path d="M 334 268 L 334 278"/>' +
        '<circle cx="340" cy="254" r="20" fill="' + CREAM + '"/>' +
        '<path d="M 324 248 C 326 234 342 228 354 234 C 362 238 364 248 362 258 C 354 250 342 248 332 252 C 329 254 326 254 324 248 Z" fill="' + INK + '"/>' +
        '<circle cx="344" cy="222" r="10" fill="' + INK + '"/>' +
      '</g>' +
      '<path d="M 350 254 q 4 2 8 0" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' +
      /* caption */
      hand("퇴근,", 104, 122, 64, -4);
  }

  var BUILDERS = { rest: sceneRest, hold: sceneHold, morning: sceneMorning, collapse: sceneCollapse, jump: sceneJump, dusk: sceneDusk };

  /* 노드 art 키 → 장면 */
  var ART_MAP = {
    cover: "rest",
    desk_morning: "hold",
    paper_pile: "morning", hidden_mask: "morning", cold_stare: "morning",
    lunch_desk: "collapse", mirror: "collapse",
    walk: "rest", breathe: "rest",
    explosion: "jump", angry_call: "jump", handover: "jump",
    dusk_request: "dusk", dusk_call: "dusk", dusk_handover: "dusk", dusk_walk: "dusk",
    night_desk: "rest", night_mask: "rest", night_bags: "rest", night_home: "rest"
  };
  var LABEL = {
    rest: "쉼,", hold: "놓아버려", morning: "또 왔다,", collapse: "나… 어떡하지?",
    jump: "탈출 점프", dusk: "퇴근,"
  };

  function build(key) {
    var k = BUILDERS[key] ? key : "rest";
    uid += 1;
    var inner = BUILDERS[k]("ia" + uid + "_");
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 480" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + LABEL[k] + '" class="ink-svg">' + inner + '</svg>';
  }

  window.INK_ART = {
    SCENES: ["rest", "hold", "morning", "collapse", "jump", "dusk"],
    LABEL: LABEL,
    sceneFor: function (artKey) { return ART_MAP[artKey] || "rest"; },
    sceneKey: function (key) { return BUILDERS[key] ? key : "rest"; },
    svg: function (keyOrArt) {
      var k = BUILDERS[keyOrArt] ? keyOrArt : (ART_MAP[keyOrArt] || "rest");
      return build(k);
    },
    caption: function (key) { return LABEL[key] || ""; }
  };
})();
