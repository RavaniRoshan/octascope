import React from 'react';
import './style.css';

// Edit the column data to change labels, destinations, or grouping.
const columns = [
  {title:'Platform', groups:[
    ['Overview', [['How it Works','/platform/how-it-works'],['Platform Components','/platform/platform-components'],['Powering GTM AI','/platform/powering-gtm-ai']]],
    ['Workflows', [['What are Workflows?','/platform/what-are-workflows'],['Building Workflows','/platform/building-workflows'],['Copy Agents','/platform/copy-agents']]],
    ['Intelligence layer', [['Tables','/platform/tables'],['Infobase','/features/infobase'],['Brand Voice','/platform/brand-voice']]]
  ]},
  {title:'Use Cases', groups:[
    ['Sales', [['Prospecting Cockpit','/use-cases/prospecting-cockpit'],['Inbound Lead Processing','/use-cases/inbound-lead-processing'],['Deal Coaching & Forecasting','/use-cases/deal-management-forecasting']]],
    ['Marketing', [['Account Based Marketing','/use-cases/account-based-marketing'],['Content Creation','/use-cases/content-creation'],['Translation & Localization','/use-cases/localization-translation']]],
    ['Operations', [['Lead + Account Intelligence','/use-cases/lead-account-intelligence'],['CRM Enrichment','/use-cases/crm-enrichment'],['GTM Systems Integrations','/use-cases/gtm-systems-integrations']]]
  ]},
  {title:'Resources', groups:[
    ['By Team', [['Marketing','/resources/marketing'],['Sales','/resources/sales'],['Operations','/resources/operations']]],
    ['Learn more', [['Blog','/blog'],['For The Enterprise','/enterprise'],['Trust Center','https://trust.copy.ai/',true],['Webinars','/webinars']]],
    ['Get help', [['Help Center','https://support.fullcast.com/copy-ai',true],['Contact Support','mailto:copyaisupport@fullcast.com?subject=Copy.ai%20Customer%20Support%20Submission'],['Changelog','/changelog']]]
  ]},
  {title:'Other pages', groups:[['', [['Home','/'],['Pricing','/prices'],['GTM AI','https://www.copy.ai#why-gtm-ai'],['Careers','https://jobs.lever.co/CopyAI',true],['Free Tools','/tools'],['Podcasts','https://www.copy.ai/podcasts']]]]}
];
function Link({item,className}) {
  const [label,path,newTab] = item;
  return <a className={className} href={path.startsWith('/') ? `https://www.copy.ai${path}` : path} target={newTab?'_blank':undefined} rel={newTab?'noreferrer':undefined}>{label}</a>;
}
export default function App(){
  return <footer className="footer">
    <div className="footer-main"><div className="page-padding"><div className="container columns">
      {columns.map(column=><div className="column" key={column.title}>
        <div className="column-heading"><h2>{column.title}</h2><div className="rule"/></div>
        {column.groups.map(([label,links],i)=><div className={`link-group ${i===column.groups.length-1&&column.groups.length>1?'last':''}`} key={label}>
          {label&&<h3>{label}</h3>}{links.map(item=><Link key={item[0]} item={item} className="footer-link"/>)}
        </div>)}
      </div>)}
    </div></div></div>
    <div className="footer-bottom"><div className="page-padding"><div className="container bottom-layout">
      <div className="bottom-left"><img className="logo" src="https://assets.21st.dev/42nd/studio/05d62e11b13aa9932d6af265dddab4fc6509b1e9bb7b391586243e8fad569451/assets/logo.svg" alt="copy.ai"/><span>© 2025 CopyAI, Inc</span></div>
      <div className="bottom-right"><div className="legal-links">
        {[['Privacy Notice','/privacy-notice'],['Terms of Service','/terms-of-service'],['Status','https://status.copy.ai/']].map(item=><Link key={item[0]} item={item} className="legal-link"/>)}
      </div><div className="social-links">
        <a href="https://www.linkedin.com/company/copyai/" target="_blank" rel="noreferrer" aria-label="LinkedIn"><img src="https://assets.21st.dev/42nd/studio/05d62e11b13aa9932d6af265dddab4fc6509b1e9bb7b391586243e8fad569451/assets/linkedin.svg" alt=""/></a>
        <a href="https://www.facebook.com/groups/887950931991543/" target="_blank" rel="noreferrer" aria-label="Facebook"><img src="https://assets.21st.dev/42nd/studio/05d62e11b13aa9932d6af265dddab4fc6509b1e9bb7b391586243e8fad569451/assets/facebook.svg" alt=""/></a>
        <a href="https://www.twitter.com/copy_ai" target="_blank" rel="noreferrer" aria-label="X"><img src="https://assets.21st.dev/42nd/studio/05d62e11b13aa9932d6af265dddab4fc6509b1e9bb7b391586243e8fad569451/assets/x.svg" alt=""/></a>
      </div></div>
    </div></div></div>
  </footer>;
}
