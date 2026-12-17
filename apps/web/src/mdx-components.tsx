import type { MDXComponents } from 'mdx/types';

import { marketingTheme } from '@/config/marketing';

export function useMDXComponents(components: MDXComponents): MDXComponents {
  const theme = marketingTheme;

  return {
    h1: ({ children }) => (
      <h1 className="mt-12 mb-6 text-[32px] leading-[1.2] font-semibold tracking-tight text-balance text-foreground md:text-[36px]">
        {children}
      </h1>
    ),
    h2: ({ children }) => (
      <h2
        className={`mt-16 mb-5 text-[28px] leading-[1.3] font-semibold tracking-tight md:text-[32px] ${theme.content.headingColor}`}
      >
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 className={`mt-14 mb-4 text-[24px] leading-[1.4] font-semibold ${theme.content.headingColor}`}>{children}</h3>
    ),
    p: ({ children }) => (
      <p
        className={`${theme.content.fontSize} ${theme.content.lineHeight} ${theme.content.paragraphSpacing} ${theme.content.textColor}`}
      >
        {children}
      </p>
    ),
    a: ({ href, children }) => (
      <a
        href={href}
        className={`${theme.content.linkColor} ${theme.content.linkDecoration} ${theme.content.linkHoverDecoration} ${theme.transitions.default}`}
        {...(href?.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
      >
        {children}
      </a>
    ),
    blockquote: ({ children }) => (
      <blockquote
        className={`border-l-[3px] ${theme.content.blockquoteBorder} my-6 py-1 pl-5 ${theme.content.blockquoteText}`}
      >
        {children}
      </blockquote>
    ),
    ul: ({ children }) => (
      <ul className={`${theme.content.paragraphSpacing} space-y-2 ${theme.content.textColor}`}>{children}</ul>
    ),
    ol: ({ children }) => (
      <ol className={`${theme.content.paragraphSpacing} space-y-2 ${theme.content.textColor}`}>{children}</ol>
    ),
    li: ({ children }) => <li className={`${theme.content.fontSize} ${theme.content.lineHeight} ml-6`}>{children}</li>,
    strong: ({ children }) => <strong className={`font-semibold ${theme.content.headingColor}`}>{children}</strong>,
    em: ({ children }) => <em className={`italic ${theme.content.textColor}`}>{children}</em>,
    code: ({ children }) => (
      <code
        className={`${theme.content.codeInlineBg} rounded px-1.5 py-0.5 font-mono text-[15px] ${theme.content.codeInlineText} border ${theme.content.codeInlineBorder}`}
      >
        {children}
      </code>
    ),
    pre: ({ children }) => (
      <pre
        className={`${theme.content.codeBlockBg} mb-6 overflow-x-auto rounded-lg border p-6 ${theme.content.codeBlockBorder}`}
      >
        {children}
      </pre>
    ),
    hr: () => <hr className="my-12 border-border" />,
    ...components,
  };
}
