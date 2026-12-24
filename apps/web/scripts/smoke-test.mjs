import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { isIndexingAllowed } from "../lib/indexing-policy.mjs";

const require = createRequire(resolve(process.cwd(), "package.json"));
const nextCli = require.resolve("next/dist/bin/next");

const port = Number(process.env.SMOKE_PORT ?? 4173);
const origin = `http://127.0.0.1:${port}`;
const smokeEnvironment = { ...process.env, NODE_ENV: "production", QAMARIYA_ENABLE_TEST_ROUTES: "false" };
const server = spawn(process.execPath, [nextCli, "start", "-p", String(port)], {
  cwd: process.cwd(),
  env: { ...smokeEnvironment, HOSTNAME: "127.0.0.1", PORT: String(port) },
  stdio: ["ignore", "pipe", "pipe"]
});

let serverOutput = "";
server.stdout.on("data", (chunk) => { serverOutput += chunk.toString(); });
server.stderr.on("data", (chunk) => { serverOutput += chunk.toString(); });

async function waitForServer() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Next.js server exited early.\n${serverOutput}`);
    try {
      const response = await fetch(origin);
      if (response.status < 500) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Next.js server did not become ready.\n${serverOutput}`);
}

try {
  await waitForServer();

  const testOnlyCmsPreview = await fetch(new URL("/en/cms-remote-preview", origin));
  assert.equal(testOnlyCmsPreview.status, 404, "test-only remote CMS preview must remain unavailable in production");


  for (const [locale, direction] of [["ar", "rtl"], ["en", "ltr"], ["ru", "ltr"]]) {
    for (const path of [`/${locale}`, `/${locale}/about`, `/${locale}/projects`, `/${locale}/experience`, `/${locale}/contact`, `/${locale}/legal/privacy`, `/${locale}/legal/terms`, `/${locale}/articles`, `/${locale}/pages`, `/${locale}/achievements`, `/${locale}/achievements/national-virtual-robotics-ai-championship`, `/${locale}/achievements/aden-governorate-robotics-ai-award`, `/${locale}/achievements/school-creativity-award`, `/${locale}/projects/smart-tank`, `/${locale}/projects/smart-farm`, `/${locale}/projects/doctor-assistant-robot`, `/${locale}/projects/safe-home`, `/${locale}/projects/autonomous-navigation-robot`]) {
      const response = await fetch(new URL(path, origin));
      assert.equal(response.status, 200, `${path} should return HTTP 200`);
      const html = await response.text();
      assert.equal(response.headers.get("x-content-type-options"), "nosniff", `${path} should disable MIME sniffing`);
      assert.equal(response.headers.get("x-dns-prefetch-control"), "off", `${path} should disable DNS prefetching`);
      assert.equal(response.headers.get("x-frame-options"), "DENY", `${path} should not be embeddable in frames`);
      assert.equal(response.headers.get("x-permitted-cross-domain-policies"), "none", `${path} should disable legacy cross-domain policies`);
      assert.equal(response.headers.get("x-download-options"), "noopen", `${path} should harden downloaded HTML in legacy browsers`);
      assert.equal(response.headers.get("origin-agent-cluster"), "?1", `${path} should request origin-keyed agent isolation`);
      assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin", `${path} should limit cross-origin referrer disclosure`);
      assert.equal(response.headers.get("cross-origin-opener-policy"), "same-origin", `${path} should isolate its browsing context group`);
      assert.match(response.headers.get("permissions-policy") ?? "", /camera=\(\), microphone=\(\), geolocation=\(\), payment=\(\)/, `${path} should disable unused powerful browser features`);
      assert.match(html, new RegExp(`<html[^>]*lang="${locale}"[^>]*dir="${direction}"`, "i"), `${path} should expose language and direction on the document root`);
      assert.match(html, /hrefLang="ar"/i, `${path} should expose Arabic alternate metadata`);
      assert.match(html, /hrefLang="en"/i, `${path} should expose English alternate metadata`);
      assert.match(html, /hrefLang="ru"/i, `${path} should expose Russian alternate metadata`);
      assert.match(html, /href="#main-content"/i, `apps/web/scripts/smoke-test.mjs should expose a skip-navigation link`);
      assert.match(html, /<main[^>]*id="main-content"/i, `apps/web/scripts/smoke-test.mjs should expose the main landmark target`);
      assert.match(html, /aria-controls="qam-primary-navigation"/i, `apps/web/scripts/smoke-test.mjs should expose the mobile navigation relationship`);
      for (const segment of ["articles", "pages", "achievements"]) {
        assert.match(html, new RegExp(`href="/${locale}/${segment}"`), `localized primary navigation should link to /${locale}/${segment}`);
      }
      if (!path.includes("/legal/")) assert.match(html, /class="qam-footer-legal"/, `${path} should link to the legal pages from its footer`);
    }
  }


  for (const [locale, projectHeading, approachHeading, contactHeading] of [
    ["ar", "خمس أفكار نكتشفها بالتجربة والبناء.", "يبدأ الأمر بالفضول، ثم نرسم طريقاً واضحاً.", "هل لديك فكرة تستحق التجربة؟"],
    ["en", "Five ideas, explored through making.", "Curiosity first. Then a clear path forward.", "Have an idea worth exploring?"],
    ["ru", "Пять идей, проверенных на практике.", "Сначала любопытство, затем ясный план.", "Есть идея, которую стоит исследовать?"]
  ]) {
    const response = await fetch(new URL("/" + locale, origin));
    const html = await response.text();
    assert.equal(response.status, 200, "localized homepage should load for " + locale);
    assert.ok(html.includes(projectHeading), "homepage project section should be localized for " + locale);
    assert.ok(html.includes(approachHeading), "homepage approach section should be localized for " + locale);
    assert.ok(html.includes(contactHeading), "homepage contact section should be localized for " + locale);
    assert.equal((html.match(/class="qam-home-project-card"/g) ?? []).length, 5, "homepage should render five project cards");
    assert.equal((html.match(/class="qam-home-approach-card"/g) ?? []).length, 3, "homepage should render three approach steps");
    assert.equal((html.match(/class="qam-home-focus-list"/g) ?? []).length, 1, "homepage should render focus areas");
  }

  for (const asset of ["/assets/profile.webp", "/assets/brand/emblem-rosette.png", "/favicon/favicon.svg"]) {
    const response = await fetch(new URL(asset, origin));
    assert.equal(response.status, 200, `${asset} should be served`);
  }

  for (const [folder, prefix, total] of [["achievements", "cert", 12], ["courses", "course", 7]]) {
    for (let index = 1; index <= total; index += 1) {
      const asset = `/assets/${folder}/${prefix}${index}.webp`;
      const response = await fetch(new URL(asset, origin));
      assert.equal(response.status, 200, `${asset} should be served`);
      assert.match(response.headers.get("content-type") ?? "", /image\/webp/i, `${asset} should be served as WebP`);
    }
  }

  for (const [locale, heading] of [["ar", "اكتب تفاصيل رسالتك"], ["en", "Prepare a project enquiry"], ["ru", "Подготовить сообщение"]]) {
    const response = await fetch(new URL("/" + locale + "/contact", origin));
    const html = await response.text();
    assert.equal(response.status, 200, "localized contact page should load for " + locale);
    assert.ok(html.includes('class="qam-contact-composer"'), "contact composer should render for " + locale);
    assert.ok(html.includes(heading), "contact composer should be translated for " + locale);
    assert.ok(html.includes('name="message"'), "contact composer should expose the message field for " + locale);
  }

  for (const locale of ["ar", "en", "ru"]) {
    const response = await fetch(new URL("/" + locale + "/projects", origin));
    const html = await response.text();
    assert.equal(response.status, 200, "localized project explorer should load for " + locale);
    assert.match(html, /type="search"/, "project explorer should server-render its search field");
    assert.match(html, /qam-project-filter-group/, "project explorer should server-render its category filters");
    assert.equal((html.match(/class="qam-project-card"/g) ?? []).length, 5, "project explorer should render all five projects before filtering");
  }

  for (const locale of ["ar", "en", "ru"]) {
    for (const slug of ["national-virtual-robotics-ai-championship", "aden-governorate-robotics-ai-award", "school-creativity-award"]) {
      const response = await fetch(new URL("/" + locale + "/achievements/" + slug, origin));
      const html = await response.text();
      assert.equal(response.status, 200, "localized achievement detail should load: " + locale + "/" + slug);
      assert.match(html, /qam-achievement-detail/, "achievement detail should render its dedicated layout");
    }
    for (const slug of ["smart-tank", "smart-farm", "doctor-assistant-robot", "safe-home", "autonomous-navigation-robot"]) {
      const response = await fetch(new URL("/" + locale + "/projects/" + slug, origin));
      const html = await response.text();
      assert.equal(response.status, 200, "localized project case study should load: " + locale + "/" + slug);
      assert.match(html, /qam-case-study-index/, "case study should render its project index");
      assert.match(html, /rel="next"|rel="prev"/, "case study should provide adjacent navigation where applicable");
      assert.match(html, /project-challenge/, "case study should include its challenge anchor");
      assert.match(html, /project-approach/, "case study should include its approach anchor");
      assert.match(html, /project-outcome/, "case study should include its outcome anchor");
    }
  }

  const experienceResponse = await fetch(new URL("/en/experience", origin));
  const experienceHtml = await experienceResponse.text();
  assert.equal((experienceHtml.match(/class="qam-certificate-card"/g) ?? []).length, 19, "experience page should render all nineteen original documents");
  assert.ok(experienceHtml.includes("qam-course-grid"), "experience page should render a separate course gallery");


  for (const [locale, headings] of [
    ["ar", ["سياسة الخصوصية", "شروط الاستخدام"]],
    ["en", ["Privacy policy", "Terms of use"]],
    ["ru", ["Политика конфиденциальности", "Условия использования"]]
  ]) {
    for (const [index, document] of ["privacy", "terms"].entries()) {
      const response = await fetch(new URL(`/${locale}/legal/${document}`, origin));
      const html = await response.text();
      assert.equal(response.status, 200, `localized ${document} page should load for ${locale}`);
      if (isIndexingAllowed({ nodeEnv: smokeEnvironment.NODE_ENV, vercelEnv: smokeEnvironment.VERCEL_ENV, override: smokeEnvironment.QAMARIYA_INDEXING_ENABLED })) {
        assert.match(html, /<meta name="robots" content="index, follow"/i, `${locale}/${document} must remain indexable on production GitHub Pages`);
      } else {
        assert.match(html, /<meta name="robots" content="noindex, nofollow"/i, `${locale}/${document} must stay out of non-production indexes`);
      }
      assert.ok(html.includes('class="qam-legal-document"'), "legal document layout should render");
      assert.ok(html.includes(headings[index]), `${document} title should be translated for ${locale}`);
      assert.ok(html.includes('href="/' + locale + '/legal/privacy"'), "privacy navigation should be present");
      assert.ok(html.includes('href="/' + locale + '/legal/terms"'), "terms navigation should be present");
      assert.ok(html.includes("esmailll.safwan@gmail.com"), "legal contact address should be available");
      assert.ok((html.match(/class="qam-legal-sections"/g) ?? []).length === 1, "legal sections should render");
    }
  }


  for (const [locale, methodHeading, focusHeading, contactHeading] of [
    ["ar", "كيف أتعامل مع الفكرة", "مجالات أواصل استكشافها", "أحياناً يبدأ العمل الجيد بمحادثة."],
    ["en", "How I approach a problem", "Areas I keep exploring", "Good work often starts with a conversation."],
    ["ru", "Как я подхожу к задачам", "Области постоянного интереса", "Хорошая работа часто начинается с разговора."]
  ]) {
    const response = await fetch(new URL("/" + locale + "/about", origin));
    const html = await response.text();
    assert.equal(response.status, 200, "localized about page should load for " + locale);
    assert.ok(html.includes(methodHeading), "about method section should be localized for " + locale);
    assert.ok(html.includes(focusHeading), "about focus section should be localized for " + locale);
    assert.ok(html.includes(contactHeading), "about contact section should be localized for " + locale);
    assert.equal((html.match(/class="qam-about-method-card"/g) ?? []).length, 3, "about page should render three method cards");
    assert.equal((html.match(/class="qam-about-focus-card"/g) ?? []).length, 4, "about page should render four focus cards");
  }

  const sitemapResponse = await fetch(new URL("/sitemap.xml", origin));
  assert.equal(sitemapResponse.status, 200, "sitemap should be served");
  const sitemapXml = await sitemapResponse.text();
  for (const locale of ["ar", "en", "ru"]) {
    assert.ok(sitemapXml.includes(`<loc>${process.env.NEXT_PUBLIC_SITE_URL ?? "https://yfqqp.github.io/esmail.web"}/${locale}</loc>`), `sitemap should include /${locale}`);
    assert.ok(sitemapXml.includes(`hreflang="${locale}"`), `sitemap should include ${locale} alternate links`);
  }
  assert.ok(sitemapXml.includes('hreflang="x-default"'), "sitemap should include x-default alternates");
  assert.equal((sitemapXml.match(/<url>/g) ?? []).length, 54, "sitemap should include all fifty-four localized routes");
  for (const slug of ["national-virtual-robotics-ai-championship", "aden-governorate-robotics-ai-award", "school-creativity-award"]) {
    for (const locale of ["ar", "en", "ru"]) assert.ok(sitemapXml.includes(`/${locale}/achievements/${slug}`), `sitemap should include ${locale} achievement ${slug}`);
  }
  for (const slug of ["smart-tank", "smart-farm", "doctor-assistant-robot", "safe-home", "autonomous-navigation-robot"]) {
    for (const locale of ["ar", "en", "ru"]) assert.ok(sitemapXml.includes(`/${locale}/projects/${slug}`), `sitemap should include ${locale} ${slug}`);
  }

  const robotsResponse = await fetch(new URL("/robots.txt", origin));
  assert.equal(robotsResponse.status, 200, "robots.txt should be served");
  const robotsText = await robotsResponse.text();
  if (isIndexingAllowed({
    nodeEnv: smokeEnvironment.NODE_ENV,
    vercelEnv: smokeEnvironment.VERCEL_ENV,
    override: smokeEnvironment.QAMARIYA_INDEXING_ENABLED
  })) {
    assert.match(robotsText, /Allow:\s*\//, "indexable production robots.txt should allow crawling");
    assert.match(robotsText, /Sitemap:/, "indexable production robots.txt should reference the sitemap");
    assert.doesNotMatch(robotsText, /Disallow:\s*\//, "indexable production robots.txt must not block crawling");
  } else {
    assert.match(robotsText, /Disallow:\s*\//, "non-indexable robots.txt should block crawling");
    assert.doesNotMatch(robotsText, /Sitemap:/, "non-indexable robots.txt must not advertise its sitemap");
  }

  const editorPreview = await fetch(new URL("/en/editor-preview", origin));
  assert.equal(editorPreview.status, 404, "the local visual editor preview must not be exposed in production");
  const cmsPreview = await fetch(new URL("/en/cms-preview", origin));
  assert.equal(cmsPreview.status, 404, "the local CMS workbench preview must not be exposed in production");
  const aiPreview = await fetch(new URL("/en/ai-control-preview", origin));
  assert.equal(aiPreview.status, 404, "the local AI control center preview must not be exposed in production");
  const mediaPreview = await fetch(new URL("/en/media-preview", origin));
  assert.equal(mediaPreview.status, 404, "the local media library preview must not be exposed in production");

  const unavailableMessages = {
    ar: "هذا المحتوى غير متاح أو لم يعد منشوراً.",
    en: "This content is unavailable or is no longer published.",
    ru: "Материал недоступен или больше не опубликован."
  };
  for (const [locale, direction] of [["ar", "rtl"], ["en", "ltr"], ["ru", "ltr"]]) {
    const response = await fetch(new URL("/" + locale + "/projects/not-a-real-project", origin));
    const html = await response.text();
    assert.equal(response.status, 200, "CMS outage should render a recoverable localized unavailable state for " + locale);
    const serializedDocument = html.replace(/\\/g, "");
    assert.ok(
      new RegExp('<html[^>]*lang="' + locale + '"', "i").test(html) ||
        serializedDocument.includes('"lang":"' + locale + '"'),
      "localized unavailable document should retain its language"
    );
    assert.ok(
      new RegExp('<html[^>]*dir="' + direction + '"', "i").test(html) ||
        serializedDocument.includes('"dir":"' + direction + '"'),
      "localized unavailable document should retain its text direction"
    );
    assert.ok(html.includes(unavailableMessages[locale]), "localized CMS unavailable message should be rendered for " + locale);
    assert.match(html, /<meta name="robots" content="noindex, follow"/i, "unavailable CMS content must not be indexed for " + locale);
    assert.ok(html.includes("/" + locale + "/projects"), "localized unavailable page should link back to its collection for " + locale);
  }

  const missing = await fetch(new URL("/en/this-route-does-not-exist", origin));
  assert.equal(missing.status, 404, "unknown routes should return HTTP 404");

  console.log("QAMARIYA smoke tests passed: 54 localized routes including nine achievement detail routes, five-project homepage, multilingual contact composer, sitemap, robots, 19 certificate assets, editor/CMS isolation and localized CMS outage handling.");
} finally {
  server.kill("SIGTERM");
}
