// 플레이스팀 사이트 빌드 설정
// src 폴더의 내용을 읽어 _site 폴더에 완성된 웹페이지를 만듭니다.
import { EleventyHtmlBasePlugin } from '@11ty/eleventy';

import { registerSiteContent } from "./lib/site-content.js";

export default function (eleventyConfig) {
  eleventyConfig.addPlugin(EleventyHtmlBasePlugin);
  eleventyConfig.setNunjucksEnvironmentOptions({autoescape:true});
  // Supabase-generated articles are intentionally excluded from Git, not from builds.
  eleventyConfig.setUseGitIgnore(false);
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/admin/*.js");
  eleventyConfig.addPassthroughCopy("src/admin/*.css");
  eleventyConfig.addPassthroughCopy({ "src/static": "/" });

  registerSiteContent(eleventyConfig);

  return {
    pathPrefix: process.env.SITE_PATH_PREFIX || '/',
    dir: { input: "src", includes: "_includes", data: "_data", output: "_site" },
    markdownTemplateEngine: false,
    htmlTemplateEngine: "njk",
  };
}
