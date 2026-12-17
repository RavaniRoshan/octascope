import { useEffect, useRef, useState } from 'react';
import lottie from 'lottie-web';

function DemoButton() {
  const [phase, setPhase] = useState('rest');
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const enter = () => { clearTimeout(timer.current); setPhase('hover'); };
  const leave = () => { clearTimeout(timer.current); setPhase('leave'); timer.current = setTimeout(() => setPhase('rest'), 500); };
  return <a className={`demo-button ${phase}`} href="https://www.copy.ai/request-a-demo" onMouseEnter={enter} onMouseLeave={leave} onFocus={enter} onBlur={leave} aria-label="Get a demo">
    <span className="button-window"><span className="button-roll" aria-hidden="true">
      <span className="button-row">Get a demo<img src="https://assets.21st.dev/42nd/studio/add2b9634993085df4cbb0b83ec4fa3c3e0f38ce6db41c5ac392168fb3c5b996/assets/arrow-black.svg" alt="" /></span>
      <span className="button-row white">Get a demo<img src="https://assets.21st.dev/42nd/studio/add2b9634993085df4cbb0b83ec4fa3c3e0f38ce6db41c5ac392168fb3c5b996/assets/arrow-white.svg" alt="" /></span>
      <span className="button-row">Get a demo<img src="https://assets.21st.dev/42nd/studio/add2b9634993085df4cbb0b83ec4fa3c3e0f38ce6db41c5ac392168fb3c5b996/assets/arrow-black.svg" alt="" /></span>
    </span></span>
  </a>;
}

export default function App() {
  const graphic = useRef(null);
  useEffect(() => {
    const animation = lottie.loadAnimation({container:graphic.current, renderer:'svg', loop:true, autoplay:true, path:'https://assets.21st.dev/42nd/studio/add2b9634993085df4cbb0b83ec4fa3c3e0f38ce6db41c5ac392168fb3c5b996/assets/cta.json', rendererSettings:{preserveAspectRatio:'xMidYMid meet'}});
    return () => animation.destroy();
  }, []);
  return <main><section className="demo-cta" aria-labelledby="demo-heading">
    <div className="content-padding"><div className="content-container"><div className="demo-copy">
      <h2 id="demo-heading">See the Copy.ai platform in action&nbsp;</h2>
      <p>Get a demo and discover how go-to-market teams use Copy.ai to supercharge their revenue engine and achieve full GTM Velocity.</p>
      <div className="button-container"><DemoButton /></div>
    </div></div></div>
    <div className="graphic" aria-hidden="true"><div className="lottie" ref={graphic} /><img className="mobile-graphic" src="https://assets.21st.dev/42nd/studio/add2b9634993085df4cbb0b83ec4fa3c3e0f38ce6db41c5ac392168fb3c5b996/assets/cta-mobile.svg" alt="" /></div>
  </section></main>;
}
