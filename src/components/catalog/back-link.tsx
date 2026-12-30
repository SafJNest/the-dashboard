import { component$, useContext } from '@qwik.dev/core';
import { Link } from '@qwik.dev/router';
import { SOUNDS_PATH } from '../../lib/catalog';
import { Icon } from '../dashboard/icons';
import { isFiltered, SearchContext } from './catalog-context';

export const BackLink = component$(() => {
  const search = useContext(SearchContext);
  return (
    <Link href={`${SOUNDS_PATH}/`} class="text-button back-link" prefetchData="off">
      <Icon name="back" />{isFiltered(search) ? 'Back to results' : 'All sounds'}
    </Link>
  );
});
