import { type CollectionEntry, getCollection } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

const LANGUAGE_NAMES: Record<Post['data']['lang'], string> = { tr: 'Türkçe', en: 'English' };

/** A post's id without its language folder: "en/foo" and "foo" are the same piece. */
export const pieceOf = (post: Post): string => post.id.replace(/^en\//, '');

export const urlOf = (post: Post): string => `/blog/${post.id}/`;

export const languageName = (post: Post): string => LANGUAGE_NAMES[post.data.lang];

export function formatDate(post: Post): string {
	return new Intl.DateTimeFormat(post.data.lang === 'tr' ? 'tr-TR' : 'en-US', {
		dateStyle: 'long',
		timeZone: 'UTC',
	}).format(post.data.pubDate);
}

/** Every version of every piece, newest piece first; within a piece English comes first. */
export async function getPieces(): Promise<Post[][]> {
	const posts = await getCollection('blog');
	const pieces = new Map<string, Post[]>();
	for (const post of posts) {
		const key = pieceOf(post);
		pieces.set(key, [...(pieces.get(key) ?? []), post]);
	}
	return [...pieces.values()]
		.map((versions) => versions.sort((a, b) => (a.data.lang === 'en' ? -1 : 1) - (b.data.lang === 'en' ? -1 : 1)))
		.sort((a, b) => (b[0]?.data.pubDate.valueOf() ?? 0) - (a[0]?.data.pubDate.valueOf() ?? 0));
}
