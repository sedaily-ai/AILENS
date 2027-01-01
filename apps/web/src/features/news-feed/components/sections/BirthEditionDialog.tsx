'use client';

import dynamic from 'next/dynamic';

export const BirthEditionDialog = dynamic(() => import('./BirthEdition'), { ssr: false });
