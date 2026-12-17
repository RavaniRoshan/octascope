const tags = {
  sales: 'https://assets.21st.dev/42nd/studio/d30f64984d01045bb9a4c55e8f1308e0563a39094056a021213a21424d7d7a38/assets/sales.svg',
  operations: 'https://assets.21st.dev/42nd/studio/d30f64984d01045bb9a4c55e8f1308e0563a39094056a021213a21424d7d7a38/assets/operations.svg',
  marketing: 'https://assets.21st.dev/42nd/studio/d30f64984d01045bb9a4c55e8f1308e0563a39094056a021213a21424d7d7a38/assets/marketing.svg',
};
const cases = [
  {title:'Prospecting Cockpit',tags:['sales','operations'],description:'Deeply research accounts + contacts to draft high-quality sales outreach. Drive deep customer relationships while you\u00a0double your pipegen per rep',slug:'prospecting-cockpit'},
  {title:'Content Creation',tags:['marketing'],description:'Power your content engine with AI — SEO, thought leadership, use cases, social, and more. Drafts delivered in\u00a0seconds, not weeks',slug:'content-creation'},
  {title:'Inbound Lead Processing',tags:['sales','operations'],description:'Automatically enrich, research, and engage your marketing generated leads in seconds. Minimize speed-to-lead, maximize conversions',slug:'inbound-lead-processing',newTab:true},
  {title:'Account Based Marketing',tags:['sales','marketing'],description:'Get rich insights on accounts, industries, and personas to inform ABM\u00a0plays. Then, have AI create hyper-relevant, high-context assets at scale.',slug:'account-based-marketing'},
  {title:'Translation + Localization',tags:['marketing'],description:'Produce native speaker level translations for any language. All in real-time, for a fraction of the cost of translation agencies.',slug:'localization-translation'},
  {title:'Deal Coaching + Forecasting',tags:['sales','operations'],description:'Get meaningful, customizable insights from sales transcripts. Put AI to work to score deals, suggest strategies, and predict close dates.',slug:'deal-management-forecasting'},
];
function PlaybookCard({item}) {
  return <article className="playbook-card">
    <div className="tags">{item.tags.map(tag=><img key={tag} src={tags[tag]} alt={tag} />)}</div>
    <h3>{item.title}</h3>
    <div className="description">{item.description}</div>
    <div className="actions">
      <a className="demo" href="https://www.copy.ai/request-a-demo" target={item.newTab?'_blank':undefined} rel={item.newTab?'noreferrer':undefined}><span className="button-inner"><span>Get Demo</span></span></a>
      <a className="learn" href={`https://www.copy.ai/use-cases/${item.slug}`}>Learn more</a>
    </div>
  </article>
}
export default function App(){return <main><section className="playbook" aria-labelledby="playbook-title">
  <div className="global-padding"><div className="container">
    <h2 id="playbook-title">Design Your GTM AI Playbook</h2>
    <div className="intro">You can’t rely on dozens of disconnected AI copilots, narrow point solutions, or unconstrained AI agents.<br/>Your GTM AI strategy deserves a platform that drives every use case and connects every team.</div>
    <div className="cards">{cases.map(item=><PlaybookCard key={item.title} item={item}/>)}</div>
  </div></div><div className="bottom-spacer"/>
</section></main>}
