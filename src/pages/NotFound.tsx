import { Link } from 'react-router-dom';
import { Envelope } from '../components/Envelope';
import { useMeta } from '../lib/site';
export default function NotFound() {
  useMeta('Page not found');
  return (
    <section className="container-page py-20 text-center">
      <div className="mx-auto w-48"><Envelope color="#D5CBE3" width="100%" /></div>
      <h1 className="mt-10 text-[44px]">This letter got <em className="text-rose-deep">lost</em> in the post.</h1>
      <p className="lede mx-auto mt-4 max-w-md">We couldn't find that page. Let's get you back somewhere lovely.</p>
      <Link to="/" className="btn btn-primary mt-8">Back home</Link>
    </section>
  );
}
