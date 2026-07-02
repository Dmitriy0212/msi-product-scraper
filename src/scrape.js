import { chromium } from "playwright-extra";

import fs from "fs-extra";
const URL =
  "https://us-store.msi.com/Motherboards/Intel-Platform-Motherboard/INTEL-Z890/MAG-Z890-TOMAHAWK-WIFI";

async function scrapeProduct() {
  const browser = await chromium.launch({
    headless: false,
  });
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Safari/537.36",
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();

  try {
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3000);

    const product = await page.evaluate(() => {
      const getText = (selector) =>
        document.querySelector(selector)?.textContent?.trim() || null;
      const getDescription = (selector) => {
        const el = document.querySelector(selector);
        return el?.children?.[2]?.children[0].textContent?.trim() || null;
      };

      const getAttr = (selector, attr) =>
        document.querySelector(selector)?.getAttribute(attr) || null;

      return {
        url: window.location.href,

        title: getText(".crop-text-2"),
        brand: "MSI",
        product_category: Array.from(document.querySelectorAll(".breadcrumb a"))
          .map((a) => a.textContent?.trim())
          .filter(Boolean)
          .join(" > "),
        category_tree: Array.from(
          document.querySelectorAll(".breadcrumb a")
        ).map((li) => ({
          name: li.textContent?.trim() || null,
          url: li.href || null,
        })),

        sale_price: null,

        availability: document.body.innerText.includes("Out of stock")
          ? "out_of_stock"
          : "in_stock",

        image_url: getAttr("#imagePopup", "src"),

        additional_image_urls: Array.from(
          document.querySelectorAll(".swiper-wrapper img")
        ).map((img) => img.src),

        description: getText(".col-md-6 div p") || null,

        specs: Array.from(
          document.querySelectorAll(".table.table-borderless tr")
        )
          .map((tr) => {
            const name = tr.querySelector("th")?.textContent?.trim();
            const value = tr.querySelector("td")?.textContent?.trim();

            if (!name || !value) return null;

            return {
              name,
              value,
            };
          })
          .filter(Boolean),

        star_rating:
          getText("#average-rating-info")?.match(/[\d.]+/)?.[0] || null,

        review_count: Array.from(
          document.querySelectorAll(
            "#review-wrapper .pagination.rating-link, #review-wrapper > div > a"
          )
        )
          .map((el) =>
            Number(
              el
                .querySelector(".col-auto:last-child span")
                ?.textContent?.trim() || 0
            )
          )
          .reduce((sum, n) => sum + n, 0),

        gtin: null,
        mpn: null,

        scraped_at: new Date().toISOString(),
      };
    });

    await fs.ensureDir("output");
    await fs.writeJson("output/product.json", product, { spaces: 2 });

    console.log("✅ Scraping done");
  } catch (err) {
    console.error("❌ Error:", err);
  } finally {
    await browser.close();
  }
}

scrapeProduct();
