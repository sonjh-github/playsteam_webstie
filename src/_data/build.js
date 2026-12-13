// year: 저작권 표시용 / v: 올릴 때마다 바뀌는 번호. 브라우저가 예전 CSS를 기억해 두지 않게 합니다.
import { canonicalOrigin } from '../../lib/seo.js';
export default {
  year: new Date().getFullYear(),
  v: Date.now().toString(36),
  url: canonicalOrigin(process.env.SITE_URL),
  pathPrefix: (process.env.SITE_PATH_PREFIX || '/').replace(/\/$/, ''),
};
