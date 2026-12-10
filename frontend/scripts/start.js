process.env.HOST = process.env.HOST || 'localhost';
process.env.PORT = process.env.PORT || '3001';

const devServerUtils = require('react-dev-utils/WebpackDevServerUtils');
const prepareUrls = devServerUtils.prepareUrls;

devServerUtils.prepareUrls = (...args) => {
  const urls = prepareUrls(...args);
  if (!urls.lanUrlForConfig) {
    urls.lanUrlForConfig = new URL(urls.localUrlForBrowser).hostname;
  }
  return urls;
};

require('react-scripts/scripts/start');
