// Section stylesheets are imported centrally (in section order) because only
// 05 (customer-testimonial) and 09 (footer) captured App.jsx files import
// their own "./style.css"; the other seven relied on the per-section main.jsx
// entry. Importing here keeps every copied section file byte-exact.
// Duplicate imports (05, 09) are de-duplicated by the bundler module graph.
import "./sections/benchmark-report/style.css";
import "./sections/main-navigation/style.css";
import "./sections/gtm-platform/style.css";
import "./sections/gtm-ai-playbook-use-cases/style.css";
import "./sections/customer-testimonial/style.css";
import "./sections/platform-architecture/style.css";
import "./sections/gtm-ai-strategy-resources/style.css";
import "./sections/demo-call-to-action/style.css";
import "./sections/footer/style.css";

import BenchmarkReport from "./sections/benchmark-report/App.jsx";
import MainNavigation from "./sections/main-navigation/App.jsx";
import GtmPlatform from "./sections/gtm-platform/App.jsx";
import GtmAiPlaybookUseCases from "./sections/gtm-ai-playbook-use-cases/App.jsx";
import CustomerTestimonial from "./sections/customer-testimonial/App.jsx";
import PlatformArchitecture from "./sections/platform-architecture/App.jsx";
import GtmAiStrategyResources from "./sections/gtm-ai-strategy-resources/App.jsx";
import DemoCallToAction from "./sections/demo-call-to-action/App.jsx";
import Footer from "./sections/footer/App.jsx";

export default function App() {
  return (
    <>
      <div id="benchmark-report-root" className="benchmark-report-root"><BenchmarkReport /></div>
      <div id="main-navigation-root" className="main-navigation-root"><MainNavigation /></div>
      <div id="gtm-platform-root" className="gtm-platform-root"><GtmPlatform /></div>
      <div id="gtm-ai-playbook-use-cases-root" className="gtm-ai-playbook-use-cases-root"><GtmAiPlaybookUseCases /></div>
      <div id="customer-testimonial-root" className="customer-testimonial-root"><CustomerTestimonial /></div>
      <div id="platform-architecture-root" className="platform-architecture-root"><PlatformArchitecture /></div>
      <div id="gtm-ai-strategy-resources-root" className="gtm-ai-strategy-resources-root"><GtmAiStrategyResources /></div>
      <div id="demo-call-to-action-root" className="demo-call-to-action-root"><DemoCallToAction /></div>
      <div id="footer-root" className="footer-root"><Footer /></div>
    </>
  );
}
