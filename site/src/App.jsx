import Announcement from './sections/announcement/App.jsx';
import Navigation from './sections/navigation/App.jsx';
import Hero from './sections/hero/App.jsx';
import UseCases from './sections/use-cases/App.jsx';
import Answers from './sections/answers/App.jsx';
import Architecture from './sections/architecture/App.jsx';
import Resources from './sections/resources/App.jsx';
import CallToAction from './sections/cta/App.jsx';
import Footer from './sections/footer/App.jsx';

export default function App() {
  return (
    <>
      <div id="announcement-root" className="announcement-root"><Announcement /></div>
      <div id="navigation-root" className="navigation-root"><Navigation /></div>
      <div id="hero-root" className="hero-root"><Hero /></div>
      <div id="use-cases-root" className="use-cases-root"><UseCases /></div>
      <div id="answers-root" className="answers-root"><Answers /></div>
      <div id="architecture-root" className="architecture-root"><Architecture /></div>
      <div id="resources-root" className="resources-root"><Resources /></div>
      <div id="cta-root" className="cta-root"><CallToAction /></div>
      <div id="footer-root" className="footer-root"><Footer /></div>
    </>
  );
}
