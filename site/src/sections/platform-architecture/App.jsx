const features = [
  { name: 'Workflows', path: '/platform/what-are-workflows', description: 'AI-powered codifications of your processes, plays, and best practices. Unifying cross-functional teams, systems, and GTM strategies.', row: 'top' },
  { name: 'Actions', path: '/platform/actions', description: 'Building blocks that allow users to harness the power of AI without being AI experts.', row: 'second' },
  { name: 'Agents', path: '/platform/copy-agents', description: 'Automate targeted tasks by combining AI decision-making with proper guardrails.', row: 'second' },
  { name: 'Tables', path: '/platform/tables', description: 'A queryable data foundation that consolidates disparate sources to power AI automation.', row: 'third' },
  { name: 'Chat', path: '/chat', description: 'A prompting interface that allows users to rapidly complete one-off tasks and to-dos.', row: 'third' },
  { name: 'Infobase', path: '/features/infobase', description: "A centralized repository for your company's essential information to inform content generation.", row: 'fourth' },
  { name: 'Brand Voice', path: '/platform/brand-voice', description: 'The definition of your brand’s unique personality that ensures consistent, authentic content outputs.', row: 'fourth' },
];
function Feature({ feature }) {
  const Heading = feature.row === 'top' ? 'h3' : 'h4';
  return <a className={`feature ${feature.row}`} href={`https://www.copy.ai${feature.path}`}><Heading>{feature.name}</Heading><p>{feature.description}</p></a>;
}
export default function App() {
  return <main><section className="architecture" aria-labelledby="architecture-heading"><div className="container">
    <h2 id="architecture-heading">The anti-point solution platform</h2>
    <p className="intro">Don’t end up with a bloated set of AI point solutions. Our&nbsp;platform architecture helps you solve any GTM use case.</p>
    <div className="platform">
      <div className="platform-top">
        <div className="platform-intro"><h3>GTM AI&nbsp;Platform</h3><p>Secure, vertical AI-native platform<br/>for&nbsp;business-critical operations</p><img src="https://assets.21st.dev/42nd/studio/b2de38e3cab8c9f838a485aa1d6b711270003344a3cb0ecb189030faddb3c028/assets/security.avif" alt="Security logos: AICPA SOC 2, GDPR, SSO" /></div>
        <div className="feature-group upper">{features.slice(0,3).map(feature=><Feature key={feature.name} feature={feature}/>)}</div>
        <div className="feature-group lower">{features.slice(3).map(feature=><Feature key={feature.name} feature={feature}/>)}</div>
        <div className="integrations"><h3>2,000+ Integrations</h3><img src="https://assets.21st.dev/42nd/studio/b2de38e3cab8c9f838a485aa1d6b711270003344a3cb0ecb189030faddb3c028/assets/integrations.avif" alt="Integrations logos: Salesforce, HubSpot, GONG, Zapier, Outreach, Salesloft"/></div>
      </div>
      <div className="platform-bottom"><div className="model-title"><h3>LLM Model Agnostic</h3></div><div className="models">
        <div className="model first"><img src="https://assets.21st.dev/42nd/studio/b2de38e3cab8c9f838a485aa1d6b711270003344a3cb0ecb189030faddb3c028/assets/openai.svg" width="123" height="36" alt="OpenAI"/></div>
        <div className="model"><img src="https://assets.21st.dev/42nd/studio/b2de38e3cab8c9f838a485aa1d6b711270003344a3cb0ecb189030faddb3c028/assets/anthropic.svg" width="114" height="13" alt="Anthropic"/></div>
        <div className="model"><img src="https://assets.21st.dev/42nd/studio/b2de38e3cab8c9f838a485aa1d6b711270003344a3cb0ecb189030faddb3c028/assets/gemini.svg" width="96" height="50" alt="Gemini"/></div>
        <div className="model"><img src="https://assets.21st.dev/42nd/studio/b2de38e3cab8c9f838a485aa1d6b711270003344a3cb0ecb189030faddb3c028/assets/perplexity.svg" width="130" height="29" alt="Perplexity"/></div>
      </div></div>
    </div>
    <p className="last-line">For every page in your playbook, <strong>“There’s a workflow for that.”</strong></p>
  </div></section></main>;
}
