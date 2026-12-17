import React, {useEffect, useRef, useState} from 'react';
import menus from './menu-data.json';

function Chevron({open}) {return <svg className={`chevron ${open?'turned':''}`} width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M6 8L10 12L14 8" stroke="currentColor" strokeWidth="1.5"/></svg>}
function Panel({menu}) {return <div className={`menu-grid ${menu.title==='GTM AI'?'gtm-grid':''}`}>
  {menu.groups.map(group=><div className="link-group" key={group.heading}><div className="group-heading">{group.heading}</div>{group.links.map(link=><a className="menu-link" href={link.href.split('?')[0]} key={link.href}><span className="icon-tile" dangerouslySetInnerHTML={{__html:link.icon}}/><span>{link.text.trim()}</span></a>)}</div>)}
  <div className="resources"><div className="group-heading">{menu.resources.heading}</div>{menu.resources.links.map(link=><a className="resource-link" href={link.href} key={link.href}>{link.text.trim()}<svg className="resource-arrow" width="17" height="17" viewBox="0 0 17 17" fill="none" aria-hidden="true"><path d="M1 16L15 2M1 1.5H15.5V15" stroke="currentColor"/></svg></a>)}</div>
</div>}
export default function App(){
 const [active,setActive]=useState(null),[mobile,setMobile]=useState(false); const nav=useRef(null), buttons=useRef({});
 useEffect(()=>{function outside(e){if(!nav.current?.contains(e.target))setActive(null)}function key(e){if(e.key==='Escape'){if(active){buttons.current[active]?.focus();setActive(null)}else setMobile(false)}} document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key)}},[active]);
 const toggle=title=>setActive(current=>current===title?null:title);
 function item(menu){let open=active===menu.title;return <div className="nav-item" key={menu.title}><button ref={e=>buttons.current[menu.title]=e} className={`nav-toggle ${open?'active':''}`} aria-expanded={open} aria-controls={`panel-${menu.title.replaceAll(' ','-')}`} onClick={()=>toggle(menu.title)} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();setActive(menu.title);setTimeout(()=>nav.current.querySelector('.dropdown a')?.focus(),0)}}}>{menu.title}<Chevron open={open && menu.title!=='GTM AI'}/></button>{open&&<div id={`panel-${menu.title.replaceAll(' ','-')}`} className="dropdown"><Panel menu={menu}/></div>}</div>}
 return <nav ref={nav} className="main-nav" aria-label="Main navigation"><div className="nav-container"><a className="brand" href="https://www.copy.ai/" aria-label="Copy.ai home"><img src="https://assets.21st.dev/42nd/studio/b01496d1e956761fb4d9ece662a17eb3571d85d42d52262d78a2524d27f75154/assets/logo.svg" alt="copy.ai" width="100" height="30"/></a><div className={`nav-menu ${mobile?'mobile-open':''}`}>
  <div className="menu-scroll">{item(menus[0])}{item(menus[1])}{item(menus[2])}<a className="pricing" href="https://www.copy.ai/prices">Pricing</a>{item(menus[3])}</div>
  <div className="mobile-actions"><a className="login" href="https://app.copy.ai/login">Login</a><a className="demo" href="https://www.copy.ai/request-a-demo">Contact Sales</a></div>
 </div><div className="nav-actions"><a className="login" href="https://app.copy.ai/login">Login</a><a className="demo" href="https://www.copy.ai/request-a-demo">Get a Demo</a></div><button className={`burger ${mobile?'opened':''}`} aria-label={mobile?'Close menu':'Open menu'} aria-expanded={mobile} onClick={()=>{setMobile(!mobile);setActive(null)}}><span/><span/><span/></button></div></nav>
}
