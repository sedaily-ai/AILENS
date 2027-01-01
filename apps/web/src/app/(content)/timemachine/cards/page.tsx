import { publicCards } from '@/widgets/TimemachinePage/journey/archiveSource';
import { yearPath } from '@/widgets/TimemachinePage/journey/publicCards';
import { serviceMeta, ServiceSchema } from '@/shared/lib/seo/meta/servicePage';
import { machine, collection } from './collection';
import s from './cards.module.css';

export const metadata = serviceMeta(collection);
export const revalidate = 300;

export default async function Page() {
  const { years } = await publicCards();
  return <>
    <ServiceSchema page={collection} parents={[machine]} type="CollectionPage" />
    <h1>{collection.title}</h1>
    <p>{collection.description}</p>
    <ul className={s.years}>
      {Array.from(years.keys()).sort().reverse().map(year =>
        <li key={year}><a href={yearPath(year)}>{year}년 <small>{years.get(year)?.length}장</small></a></li>)}
    </ul>
  </>;
}
