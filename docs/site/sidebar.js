/* ===== InduMarket B2B — Shared Sidebar ===== */
(function () {
  var page = location.pathname.split('/').pop() || '';
  var layout = document.querySelector('.page-layout');
  if (!layout) return;

  /* ── Toggle Button ── */
  var btn = document.createElement('button');
  btn.className = 'sidebar-toggle';
  btn.setAttribute('aria-label', 'Toggle sidebar');
  btn.innerHTML = '\u2630';

  /* ── Nav ── */
  var nav = document.createElement('nav');
  nav.className = 'sidebar';
  nav.innerHTML =
    '<div class="tree-root"><span class="icon">\u25C6</span> InduMarket B2B</div>' +
    '<div class="tree">' +

    '<a href="overview.html">\u0646\u0638\u0631\u0629 \u0639\u0627\u0645\u0629</a>' +
    '<a href="a0-foundations.html">A0) \u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A \u0627\u0644\u062A\u0623\u0633\u064A\u0633\u064A\u0629</a>' +
    '<div class="tree-sep"></div>' +

    /* ── A) صحة منطق الأعمال ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> A) \u0635\u062D\u0629 \u0645\u0646\u0637\u0642 \u0627\u0644\u0623\u0639\u0645\u0627\u0644</summary>' +
    '<div class="ch">' +
    '<a href="a-index.html">\u0627\u0644\u0641\u0647\u0631\u0633</a>' +

    /* ── A1) دورة حياة الطلب ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> A1) \u062F\u0648\u0631\u0629 \u062D\u064A\u0627\u0629 \u0627\u0644\u0637\u0644\u0628</summary>' +
    '<div class="ch">' +

    '<a href="a1-part1.html">A1.1 \u0627\u0644\u0627\u0633\u062A\u0641\u0633\u0627\u0631 \u0648\u0627\u0644\u062A\u0633\u0639\u064A\u0631</a>' +
    '<a href="a1-part2.html">A1.2 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0637\u0644\u0628 \u0648\u0627\u0644\u0633\u0644\u0629</a>' +
    '<a href="a1-part2.html#a13">A1.3 \u062D\u0627\u0644\u0627\u062A \u0627\u0644\u0637\u0644\u0628</a>' +
    '<a href="a1-part2.html#a14">A1.4 \u0628\u0646\u0648\u062F \u0627\u0644\u0637\u0644\u0628</a>' +
    '<a href="a1-part3.html">A1.5 \u0645\u0646\u0637\u0642 \u0627\u0644\u0645\u0648\u0627\u0641\u0642\u0629</a>' +
    '<a href="a1-part3.html#a16">A1.6 \u0627\u0644\u0642\u0628\u0648\u0644 \u0627\u0644\u062C\u0632\u0626\u064A</a>' +
    '<a href="a1-part4.html">A1.7 \u0642\u0648\u0627\u0639\u062F \u0627\u0644\u0625\u0644\u063A\u0627\u0621</a>' +
    '<a href="a1-part4.html#a18">A1.8 \u0627\u0644\u0645\u0647\u0644 \u0627\u0644\u0632\u0645\u0646\u064A\u0629</a>' +
    '<a href="a1-part4.html#a19">A1.9 \u062D\u062C\u0632 \u0627\u0644\u0645\u062E\u0632\u0648\u0646</a>' +
    '<a href="a1-part4.html#a110">A1.10 \u0627\u0644\u0634\u062D\u0646 \u0648\u0627\u0644\u062A\u0646\u0641\u064A\u0630</a>' +
    '<a href="a1-part4.html#a111">A1.11 \u0645\u0633\u0627\u0621\u0644\u0629 \u0627\u0644\u0628\u0627\u0626\u0639</a>' +
    '<a href="a1-part5.html">A1.12 \u0627\u0644\u062D\u0627\u0644\u0627\u062A \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629</a>' +
    '<a href="a1-part5.html#a113">A1.13 \u0645\u0635\u0641\u0648\u0641\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644\u0627\u062A</a>' +
    '<a href="a1-part5.html#a114">A1.14 \u0645\u0644\u062E\u0635 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A</a>' +
    '<a href="a1-part6.html">A1.G \u0627\u0644\u0641\u062C\u0648\u0627\u062A</a>' +
    '<a href="a1-part6.html#a1sc">A1.SC \u0627\u0644\u0633\u064A\u0646\u0627\u0631\u064A\u0648\u0647\u0627\u062A</a>' +

    '</div></details>' +

    /* ── A2) نموذج الدفع ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> A2) \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u062F\u0641\u0639</summary>' +
    '<div class="ch">' +
    '<a href="a2-payment.html">A2.1 \u0627\u062E\u062A\u064A\u0627\u0631 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u062F\u0641\u0639</a>' +
    '<a href="a2-payment.html#a22">A2.2 \u062D\u0627\u0644\u0627\u062A \u0627\u0644\u062F\u0641\u0639 \u0648\u0627\u0644\u062A\u062F\u0641\u0642</a>' +
    '<a href="a2-payment.html#a23">A2.3 \u0645\u0647\u0644\u0629 \u062A\u062D\u0642\u0642 \u0627\u0644\u0628\u0627\u0626\u0639</a>' +
    '<a href="a2-payment.html#a24">A2.4 \u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0627\u0644\u062F\u0641\u0639</a>' +
    '<a href="a2-payment.html#a25">A2.5 \u0627\u0644\u062A\u0635\u0639\u064A\u062F \u0648\u0627\u0644\u062E\u0644\u0627\u0641\u0627\u062A</a>' +
    '<a href="a2-payment.html#a26">A2.6 \u0627\u0644\u0645\u0631\u062D\u0644\u0629 Y</a>' +
    '</div></details>' +

    /* ── A3) محرك التسعير ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> A3) \u0645\u062D\u0631\u0643 \u0627\u0644\u062A\u0633\u0639\u064A\u0631</summary>' +
    '<div class="ch">' +
    '<a href="a3-pricing.html">A3.1 \u0647\u064A\u0643\u0644 \u0642\u0648\u0627\u0626\u0645 \u0627\u0644\u0623\u0633\u0639\u0627\u0631</a>' +
    '<a href="a3-pricing.html#a32">A3.2 \u0642\u0648\u0627\u0639\u062F \u0627\u0644\u0646\u0637\u0627\u0642\u0627\u062A</a>' +
    '<a href="a3-pricing.html#a33">A3.3 \u0623\u0648\u0644\u0648\u064A\u0629 \u0627\u0644\u062A\u0633\u0639\u064A\u0631</a>' +
    '<a href="a3-pricing.html#a34">A3.4 \u062A\u0623\u062B\u064A\u0631 \u0627\u0644\u0639\u0644\u0627\u0642\u0629</a>' +
    '<a href="a3-pricing.html#a35">A3.5 \u0642\u0648\u0627\u0639\u062F \u0627\u0644\u062A\u062C\u0645\u064A\u062F</a>' +
    '<a href="a3-pricing.html#a36">A3.6 \u062A\u062C\u0627\u0648\u0632\u0627\u062A \u0627\u0644\u062A\u0641\u0627\u0648\u0636</a>' +
    '<a href="a3-pricing.html#a37">A3.7 \u0639\u0631\u0636 \u0627\u0644\u0633\u0639\u0631</a>' +
    '<a href="a3-pricing.html#a38">A3.8 \u062E\u0635\u0645 \u0627\u0644\u0643\u0645\u064A\u0629</a>' +
    '<a href="a3-pricing.html#a39">A3.9 \u0645\u0644\u062D\u0642</a>' +
    '<a href="a3-pricing.html#a3g">A3.G \u0627\u0644\u0641\u062C\u0648\u0627\u062A</a>' +
    '</div></details>' +

    /* ── A4) محرك الثقة ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> A4) \u0645\u062D\u0631\u0643 \u0627\u0644\u062B\u0642\u0629</summary>' +
    '<div class="ch">' +
    '<a href="a4-trust.html">A4.0 \u0627\u0644\u0646\u0637\u0627\u0642</a>' +
    '<a href="a4-trust.html#a41">A4.1 \u0625\u0634\u0627\u0631\u0627\u062A \u0627\u0644\u062B\u0642\u0629</a>' +
    '<a href="a4-trust.html#a42">A4.2 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u062A\u0642\u064A\u064A\u0645\u0627\u062A</a>' +
    '<a href="a4-trust.html#a43">A4.3 \u0627\u0644\u0634\u0643\u0627\u0648\u0649 \u0648\u0627\u0644\u062F\u0639\u0645</a>' +
    '<a href="a4-trust.html#a44">A4.4 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0634\u0643\u0627\u0648\u0649</a>' +
    '<a href="a4-trust.html#a45">A4.5 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0645\u062E\u0627\u0644\u0641\u0627\u062A</a>' +
    '<a href="a4-trust.html#a46">A4.6 \u0627\u0644\u0625\u064A\u0642\u0627\u0641 \u0627\u0644\u062A\u062F\u0631\u064A\u062C\u064A</a>' +
    '<a href="a4-trust.html#a47">A4.7 \u0639\u062F\u0627\u0644\u0629 \u0627\u0644\u0628\u0627\u0626\u0639 \u0627\u0644\u062C\u062F\u064A\u062F</a>' +
    '<a href="a4-trust.html#a4g">A4.G \u0627\u0644\u0641\u062C\u0648\u0627\u062A</a>' +
    '</div></details>' +

    /* ── A5) الحالات الحافة ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> A5) \u0627\u0644\u062D\u0627\u0644\u0627\u062A \u0627\u0644\u062D\u0627\u0641\u0629</summary>' +
    '<div class="ch">' +
    '<a href="a5-edge-cases.html">A5.0 \u0627\u0644\u0647\u062F\u0641</a>' +
    '<a href="a5-edge-cases.html#a51">A5.1 \u0639\u062F\u0645 \u0627\u0633\u062A\u062C\u0627\u0628\u0629 \u0627\u0644\u0628\u0627\u0626\u0639</a>' +
    '<a href="a5-edge-cases.html#a52">A5.2 \u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0645\u0634\u062A\u0631\u064A</a>' +
    '<a href="a5-edge-cases.html#a53">A5.3 \u0646\u0632\u0627\u0639\u0627\u062A \u0627\u0644\u0623\u0633\u0639\u0627\u0631</a>' +
    '<a href="a5-edge-cases.html#a54">A5.4 \u0646\u0632\u0627\u0639\u0627\u062A \u0627\u0644\u062F\u0641\u0639</a>' +
    '<a href="a5-edge-cases.html#a55">A5.5 \u0627\u0644\u062A\u0646\u0641\u064A\u0630 \u0627\u0644\u062C\u0632\u0626\u064A</a>' +
    '<a href="a5-edge-cases.html#a56">A5.6 \u0627\u0644\u0625\u0633\u0627\u0621\u0629 \u0648\u0627\u0644\u062A\u0644\u0627\u0639\u0628</a>' +
    '</div></details>' +
    '</div></details>' +

    /* ── B) المتانة التقنية ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> B) \u0627\u0644\u0645\u062A\u0627\u0646\u0629 \u0627\u0644\u062A\u0642\u0646\u064A\u0629</summary>' +
    '<div class="ch">' +
    '<a href="b-index.html">\u0627\u0644\u0641\u0647\u0631\u0633</a>' +

    /* ── B1) البنية والحدود ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> B1) \u0627\u0644\u0628\u0646\u064A\u0629 \u0648\u0627\u0644\u062D\u062F\u0648\u062F</summary>' +
    '<div class="ch">' +
    '<a href="b1-architecture.html#b11">B1.1 \u0641\u0635\u0644 \u0627\u0644\u0645\u062D\u0631\u0643\u0627\u062A</a>' +
    '<a href="b1-architecture.html#b12">B1.2 \u0627\u062A\u062C\u0627\u0647 \u0627\u0644\u062A\u0628\u0639\u064A\u0627\u062A</a>' +
    '<a href="b1-architecture.html#b13">B1.3 \u062D\u062F\u0648\u062F \u0627\u0644\u0623\u062D\u062F\u0627\u062B</a>' +
    '<a href="b1-architecture.html#b14">B1.4 \u0645\u0646\u0639 \u0627\u0644\u062F\u0627\u0626\u0631\u064A\u0629</a>' +
    '<a href="b1-architecture.html#b15">B1.5 \u0639\u0632\u0644 \u0627\u0644\u0645\u0633\u062A\u0642\u0628\u0644\u064A</a>' +
    '</div></details>' +

    /* ── B2) سلامة نموذج البيانات ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> B2) \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A</summary>' +
    '<div class="ch">' +
    '<a href="b2-data-model.html#b21">B2.1 \u062C\u062F\u0627\u0648\u0644 \u0627\u0644\u0637\u0644\u0628\u0627\u062A</a>' +
    '<a href="b2-data-model.html#b22">B2.2 \u062C\u062F\u0627\u0648\u0644 \u0627\u0644\u062A\u0633\u0639\u064A\u0631</a>' +
    '<a href="b2-data-model.html#b23">B2.3 \u0627\u0644\u062B\u0642\u0629 \u0648\u0627\u0644\u0645\u062E\u0627\u0644\u0641\u0627\u062A</a>' +
    '<a href="b2-data-model.html#b24">B2.4 \u0633\u0644\u0627\u0645\u0629 \u0627\u0644\u0645\u0631\u0627\u062C\u0639</a>' +
    '<a href="b2-data-model.html#b25">B2.5 \u0627\u0644\u0644\u0642\u0637\u0627\u062A \u0648\u0627\u0644\u0625\u0635\u062F\u0627\u0631\u0627\u062A</a>' +
    '</div></details>' +

    /* ── B3) التتبع والمحاسبة ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> B3) \u0627\u0644\u062A\u062A\u0628\u0639 \u0648\u0627\u0644\u0645\u062D\u0627\u0633\u0628\u0629</summary>' +
    '<div class="ch">' +
    '<a href="b3-audit.html#b30">B3.0 \u0627\u0644\u0647\u062F\u0641</a>' +
    '<a href="b3-audit.html#b31">B3.1 \u0633\u062C\u0644 \u0627\u0644\u0623\u062D\u062F\u0627\u062B</a>' +
    '<a href="b3-audit.html#b32">B3.2 \u062A\u062A\u0628\u0639 \u0627\u0644\u062A\u0633\u0639\u064A\u0631</a>' +
    '<a href="b3-audit.html#b33">B3.3 \u062A\u062A\u0628\u0639 \u0627\u0644\u062B\u0642\u0629</a>' +
    '<a href="b3-audit.html#b34">B3.4 \u0646\u0633\u0628\u0629 \u0627\u0644\u0641\u0639\u0644</a>' +
    '<a href="b3-audit.html#b35">B3.5 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u062A\u0634\u063A\u064A\u0644</a>' +
    '</div></details>' +

    /* ── B4) جودة الكود ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> B4) \u062C\u0648\u062F\u0629 \u0627\u0644\u0643\u0648\u062F</summary>' +
    '<div class="ch">' +
    '<a href="b4-code-quality.html#b41">B4.1 \u0627\u0644\u062A\u062D\u0642\u0642</a>' +
    '<a href="b4-code-quality.html#b42">B4.2 \u0639\u062F\u0645 \u0627\u0644\u062A\u0643\u0631\u0627\u0631</a>' +
    '<a href="b4-code-quality.html#b43">B4.3 \u0645\u0639\u0627\u0644\u062C\u0629 \u0627\u0644\u0623\u062E\u0637\u0627\u0621</a>' +
    '<a href="b4-code-quality.html#b44">B4.4 \u062D\u062F\u0648\u062F \u0627\u0644\u0645\u0639\u0627\u0645\u0644\u0627\u062A</a>' +
    '<a href="b4-code-quality.html#b45">B4.5 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631</a>' +
    '</div></details>' +

    /* ── B5) الأمان والصلاحيات ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> B5) \u0627\u0644\u0623\u0645\u0627\u0646 \u0648\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A</summary>' +
    '<div class="ch">' +
    '<a href="b5-security.html#b51">B5.1 \u0627\u0644\u0645\u0635\u0627\u062F\u0642\u0629</a>' +
    '<a href="b5-security.html#b52">B5.2 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A RBAC</a>' +
    '<a href="b5-security.html#b53">B5.3 \u0639\u0632\u0644 \u0627\u0644\u0645\u0633\u062A\u0623\u062C\u0631\u064A\u0646</a>' +
    '<a href="b5-security.html#b54">B5.4 \u0646\u0637\u0627\u0642 \u0627\u0644\u0648\u0635\u0648\u0644</a>' +
    '<a href="b5-security.html#b55">B5.5 \u0645\u0646\u0639 \u0627\u0644\u0625\u0633\u0627\u0621\u0629</a>' +
    '<a href="b5-security.html#b5p">B5.P \u0645\u0635\u0641\u0648\u0641\u0629 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A</a>' +
    '<a href="b5-security.html#p1">P1 \u0645\u062F\u064A\u0631\u064A \u0627\u0644\u0645\u0646\u0635\u0629</a>' +
    '<a href="b5-security.html#p2">P2 \u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u0645\u0646\u0638\u0645\u0629</a>' +
    '<a href="b5-security.html#p3">P3 \u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0627\u0644\u0639\u0645\u064A\u0644</a>' +
    '<a href="b5-security.html#p4">P4 \u0639\u0632\u0644 \u0627\u0644\u0645\u0633\u062A\u0623\u062C\u0631\u064A\u0646</a>' +
    '<a href="b5-security.html#p5">P5 \u0642\u0648\u0627\u0639\u062F \u062E\u0627\u0635\u0629</a>' +
    '</div></details>' +

    '</div></details>' +

    /* ── C) الواجهة وتجربة المستخدم ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> C) \u0627\u0644\u0648\u0627\u062C\u0647\u0629 \u0648\u062A\u062C\u0631\u0628\u0629 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645</summary>' +
    '<div class="ch">' +
    '<a href="c-index.html">\u0627\u0644\u0641\u0647\u0631\u0633</a>' +

    /* ── C1) واجهة تدفق الطلب ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> C1) \u062A\u062F\u0641\u0642 \u0627\u0644\u0637\u0644\u0628</summary>' +
    '<div class="ch">' +
    '<a href="c1-order-ux.html#c11">C1.1 \u0648\u0636\u0648\u062D \u0627\u0644\u062D\u0627\u0644\u0629</a>' +
    '<a href="c1-order-ux.html#c12">C1.2 \u0627\u0644\u062A\u0641\u0627\u0648\u0636</a>' +
    '<a href="c1-order-ux.html#c13">C1.3 \u0627\u0644\u0642\u0628\u0648\u0644 \u0627\u0644\u062C\u0632\u0626\u064A</a>' +
    '<a href="c1-order-ux.html#c14">C1.4 \u0627\u0644\u062F\u0641\u0639</a>' +
    '</div></details>' +

    /* ── C2) شفافية التسعير ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> C2) \u0634\u0641\u0627\u0641\u064A\u0629 \u0627\u0644\u062A\u0633\u0639\u064A\u0631</summary>' +
    '<div class="ch">' +
    '<a href="c2-pricing.html#c21">C2.1 \u0643\u0631\u062A \u0627\u0644\u0645\u0646\u062A\u062C</a>' +
    '<a href="c2-pricing.html#c22">C2.2 \u0635\u0641\u062D\u0629 \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644</a>' +
    '<a href="c2-pricing.html#c23">C2.3 \u0644\u0642\u0637\u0629 \u0627\u0644\u0625\u0631\u0633\u0627\u0644</a>' +
    '</div></details>' +

    /* ── C3) واجهة الثقة ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> C3) \u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u062B\u0642\u0629</summary>' +
    '<div class="ch">' +
    '<a href="c3-trust-ui.html#c31">C3.1 \u0645\u0644\u0641 \u0627\u0644\u0628\u0627\u0626\u0639</a>' +
    '<a href="c3-trust-ui.html#c32">C3.2 \u0627\u0644\u062A\u0642\u064A\u064A\u0645\u0627\u062A</a>' +
    '<a href="c3-trust-ui.html#c33">C3.3 \u0627\u0644\u0634\u0643\u0627\u0648\u0649</a>' +
    '<a href="c3-trust-ui.html#c34">C3.4 \u062B\u0642\u0629 \u0627\u0644\u0645\u0634\u062A\u0631\u064A</a>' +
    '<a href="c3-trust-ui.html#c35">C3.5 \u0627\u0644\u0625\u064A\u0642\u0627\u0641 \u0648\u0627\u0644\u062A\u0634\u062F\u064A\u062F</a>' +
    '</div></details>' +

    /* ── C4) واجهة الأخطاء ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> C4) \u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u0623\u062E\u0637\u0627\u0621</summary>' +
    '<div class="ch">' +
    '<a href="c4-error-ux.html#c41">C4.1 \u0627\u0644\u062D\u0627\u0644\u0627\u062A \u0627\u0644\u0641\u0627\u0631\u063A\u0629</a>' +
    '<a href="c4-error-ux.html#c42">C4.2 \u0631\u0633\u0627\u0626\u0644 \u0627\u0644\u062A\u062D\u0642\u0642</a>' +
    '<a href="c4-error-ux.html#c43">C4.3 \u0627\u0644\u0627\u0646\u062A\u0647\u0627\u0621 \u0648\u0627\u0644\u0625\u0639\u0627\u062F\u0629</a>' +
    '</div></details>' +

    /* ── C5) الاتساق ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> C5) \u0627\u0644\u0627\u062A\u0633\u0627\u0642</summary>' +
    '<div class="ch">' +
    '<a href="c5-consistency.html#c51">C5.1 \u0623\u0646\u0645\u0627\u0637 \u0627\u0644\u0645\u0643\u0648\u0646\u0627\u062A</a>' +
    '<a href="c5-consistency.html#c52">C5.2 \u0646\u0648\u0627\u0641\u0630 \u0627\u0644\u062A\u0623\u0643\u064A\u062F</a>' +
    '<a href="c5-consistency.html#c53">C5.3 Toast/Snackbar</a>' +
    '<a href="c5-consistency.html#c54">C5.4 \u0625\u0645\u0643\u0627\u0646\u064A\u0629 \u0627\u0644\u0648\u0635\u0648\u0644</a>' +
    '</div></details>' +

    '</div></details>' +

    /* ── D) الجاهزية التشغيلية ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> D) \u0627\u0644\u062C\u0627\u0647\u0632\u064A\u0629 \u0627\u0644\u062A\u0634\u063A\u064A\u0644\u064A\u0629</summary>' +
    '<div class="ch">' +
    '<a href="d-index.html">\u0627\u0644\u0641\u0647\u0631\u0633</a>' +

    /* ── D1) المراقبة والتنبيهات ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> D1) \u0627\u0644\u0645\u0631\u0627\u0642\u0628\u0629</summary>' +
    '<div class="ch">' +
    '<a href="d1-monitoring.html#d11">D1.1 \u0627\u0644\u0645\u0631\u0627\u0642\u0628\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629</a>' +
    '<a href="d1-monitoring.html#d12">D1.2 \u0644\u0648\u062D\u0627\u062A \u0627\u0644\u062B\u0642\u0629</a>' +
    '</div></details>' +

    /* ── D2) أدوات الإدارة ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> D2) \u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0625\u062F\u0627\u0631\u0629</summary>' +
    '<div class="ch">' +
    '<a href="d2-admin-tools.html#d21">D2.1 \u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u062A\u0642\u064A\u064A\u0645\u0627\u062A</a>' +
    '<a href="d2-admin-tools.html#d22">D2.2 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0634\u0643\u0627\u0648\u0649</a>' +
    '<a href="d2-admin-tools.html#d23">D2.3 \u0627\u0644\u0645\u062E\u0627\u0644\u0641\u0627\u062A \u0648\u0627\u0644\u0625\u064A\u0642\u0627\u0641</a>' +
    '<a href="d2-admin-tools.html#d24">D2.4 \u0627\u0644\u0628\u0627\u0626\u0639 \u0627\u0644\u062C\u062F\u064A\u062F</a>' +
    '</div></details>' +

    /* ── D3) Feature Flags ── */
    '<a href="d3-feature-flags.html#d31">D3 Feature Flags</a>' +

    /* ── D4) السياسات ── */
    '<a href="d4-legal.html#d41">D4 \u0627\u0644\u0633\u064A\u0627\u0633\u0627\u062A \u0627\u0644\u0642\u0627\u0646\u0648\u0646\u064A\u0629</a>' +

    /* ── D5) استعادة الكوارث ── */
    '<a href="d5-disaster.html#d51">D5 \u0627\u0633\u062A\u0639\u0627\u062F\u0629 \u0627\u0644\u0643\u0648\u0627\u0631\u062B</a>' +

    '</div></details>' +

    '<div class="tree-sep"></div>' +
    '<a href="summary.html">\u0627\u0644\u0631\u0623\u064A \u0648\u0627\u0644\u062E\u0644\u0627\u0635\u0629</a>' +

    '<div class="tree-sep"></div>' +

    /* ── Sprints ── */
    '<details>' +
    '<summary><span class="chv">\u25BE</span> Sprints</summary>' +
    '<div class="ch">' +
    '<a href="sprints-index.html">Roadmap Overview</a>' +
    '<a href="sprints-detail.html#s0">S0 Foundation</a>' +
    '<a href="sprints-detail.html#s1">S1 Product Catalog</a>' +
    '<a href="sprints-detail.html#s2">S2 Order &amp; State Machine</a>' +
    '<a href="sprints-detail.html#s3">S3 Pricing v1</a>' +
    '<a href="sprints-detail.html#s4">S4 Payment Phase X</a>' +
    '<a href="sprints-detail.html#s5">S5 Inventory</a>' +
    '<a href="sprints-detail.html#s6">S6 Cancellations</a>' +
    '<a href="sprints-detail.html#s7">S7 Pricing v2</a>' +
    '<a href="sprints-detail.html#s8">S8 Notifications</a>' +
    '<a href="sprints-detail.html#s9">S9 Hardening</a>' +
    '<a href="sprints-detail.html#backlog">Backlog</a>' +
    '</div></details>' +

    '</div>';

  /* ── Insert into DOM ── */
  layout.insertBefore(nav, layout.firstChild);
  layout.insertBefore(btn, layout.firstChild);

  /* ── Mark active link (exact href match, no hash) ── */
  var links = nav.querySelectorAll('a[href]');
  for (var i = 0; i < links.length; i++) {
    if (links[i].getAttribute('href') === page) {
      links[i].classList.add('active');
    }
  }

  /* ── Auto-open parent <details> of active link ── */
  var active = nav.querySelector('a.active');
  if (active) {
    var el = active.parentElement;
    while (el && el !== nav) {
      if (el.tagName === 'DETAILS') el.setAttribute('open', '');
      el = el.parentElement;
    }
  }

  /* ── Toggle collapsed state (persisted) ── */
  if (localStorage.getItem('sidebar-collapsed') === '1') {
    layout.classList.add('collapsed');
  }
  btn.addEventListener('click', function () {
    layout.classList.toggle('collapsed');
    localStorage.setItem('sidebar-collapsed',
      layout.classList.contains('collapsed') ? '1' : '0');
  });
})();

/* ===== Example Popup / Modal ===== */
(function () {
  /* Open modal by example ID */
  window.openExample = function (id) {
    var modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  };

  /* Close any open modal */
  window.closeExample = function () {
    var modals = document.querySelectorAll('.modal-overlay.active');
    for (var i = 0; i < modals.length; i++) {
      modals[i].classList.remove('active');
    }
    document.body.style.overflow = '';
  };

  /* Click overlay background to close */
  document.addEventListener('click', function (e) {
    if (e.target.classList.contains('modal-overlay')) {
      closeExample();
    }
  });

  /* ESC key to close */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeExample();
  });
})();
