import React, {useState} from 'react';

const logos = [
  ['https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/6703a829d8fb552c494248b1_siemens logo.svg','Siemens'],
  ['https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/6703ad0595cd3431770860cd_rubrick logo.svg','Rubrik'],
  ['https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/67060fec51e83b2ebaf35472_logo_gong.svg','Gong'],
  ['https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/67252326eac157549840808c_logo_servicenow.svg','ServiceNow'],
  ['https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/6703ad41bc1783e8389a5d66_termofisher logo.svg','Thermo Fisher Scientific'],
  ['https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/6703ad4ddc4bf73498c2374c_Lenovo logo.svg','Lenovo'],
  ['https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/6703ad6b54b1ea82a05fcd98_juniper logo.svg','Juniper Networks'],
  ['https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/6703ad64c303fb6a205bb6b5_urban logo.svg','Urban Outfitters'],
];
export default function App(){
  const [email,setEmail]=useState('');
  return <main className="gtm-section"><section className="gtm-container" aria-label="GTM Platform">
    <div className="hero-top">
      <div className="hero-left">
        <p className="goodbye">Goodbye <span>AI Copilots</span><br/>Goodbye <span>Point Solutions</span></p>
        <div className="graph left-graph"><img src="https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/6708ecf866816c312bbfa3c0_hero-graph--left.avif" alt=""/></div>
      </div>
      <img className="mobile-graph" src="https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/6704bab22dc1c39de3ade22a_graph--mobile.avif" alt=""/>
      <div className="hero-right">
        <div className="intro">
          <div className="heading"><p>The First<br/>AI-Native</p><h1>GTM&nbsp;<br/>Platform</h1></div>
          <p className="description">Infuse AI across your go-to-market engine with a single platform — not dozens of copilots and point solutions. Codify best practices, unify data, connect teams, and eliminate GTM bloat. Power all key GTM use cases and realize the full value of AI.</p>
        </div>
        <div className="graph right-graph"><img className="tracks" src="https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/6708ecef42ae0e6abd1beaa3_hero-graph--right.avif" alt=""/><img className="graph-labels" src="https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/6707b2f6b2693143a102e7cb_graph-text.svg" alt="Create Content, Generate Pipeline, Execute Campaigns, Close Deals"/></div>
        <div className="form-position">
          <div className="form-card"><form onSubmit={e=>e.preventDefault()} aria-label="Request a demo"><input aria-label="Email address" type="email" required maxLength="256" placeholder="What's your email?" value={email} onChange={e=>setEmail(e.target.value)}/><button type="submit" disabled>Get a demo</button></form></div>
          <img className="form-spacer" src="https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/6708f05179c85c8b007159e7_form-position.avif" alt=""/>
        </div>
      </div>
    </div>
    <div className="logos"><div className="trusted">Trusted by <strong>17 million</strong> users at leading companies</div><div className="logo-window">{[0,1].map(copy=><div className={'logo-row'+(copy?' duplicate':'')} key={copy} aria-hidden={copy?true:undefined}>{logos.map(([src,alt])=><div className="logo" key={alt}><img src={copy && alt === 'ServiceNow' ? 'https://assets.21st.dev/42nd/studio/dacdec08b334ffc52632a4504b17d58481f56c6f47c8aea9fc82eb38ee0d0401/assets/670610191d5278056b47aaa5_logo_aviatrix.svg' : src} alt={copy && alt === 'ServiceNow' ? 'Aviatrix' : alt}/></div>)}</div>)}</div></div>
  </section></main>
}
