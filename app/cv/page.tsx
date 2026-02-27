/**
 * @file page.tsx
 * @description Simple CV / profile placeholder page. Edit this file to add your
 * personal CV content. Linked from the site nav as `/cv`.
 */

import React from 'react';

export default function CVPage() {
	return (
		<main style={{ padding: '80px 24px', maxWidth: 900, margin: '0 auto', position: 'relative', background: 'rgba(17,17,19,0.6)', borderRadius: 12 }}>
			<div style={{ position: 'absolute', top: 20, right: 24 }}>
				<a aria-label="Close CV" href="/" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, borderRadius: 999, border: '1px solid rgba(58,58,60,0.6)', background: 'transparent', color: '#f5f5f7', textDecoration: 'none', fontSize: 14 }}>
					×
				</a>
			</div>

			<section style={{ marginBottom: 28 }}>
				<div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
					{/* Photo placeholder */}
					<div
						aria-hidden="false"
						style={{
							width: 120,
							height: 120,
							borderRadius: 999,
							background: '#26282c', /* solid placeholder */
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							color: '#F5F5F7',
							fontSize: 14,
							boxShadow: '0 8px 30px rgba(0,0,0,0.45)',
							border: '1px solid rgba(255,255,255,0.04)',
							flex: '0 0 auto',
						}}
					>
						<span style={{ opacity: 0.9 }}>Photo</span>
					</div>

					<div style={{ minWidth: 0 }}>
						<h1 style={{ fontSize: '2.25rem', marginBottom: 8 }}>Your Name</h1>
						<p style={{ color: '#a1a1a6', marginBottom: 16 }}>Edit this file at <code>app/cv/page.tsx</code> to update your profile.</p>
						<div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
							<a href="mailto:you@example.com" style={{ color: '#2997ff' }}>you@example.com</a>
							<a href="/" style={{ color: '#2997ff' }}>Website</a>
						</div>
					</div>
				</div>
			</section>

			<section style={{ marginBottom: 20 }}>
				<h2 style={{ fontSize: '1.25rem', marginBottom: 8 }}>Summary</h2>
				<p style={{ color: '#a1a1a6' }}>Short professional summary or bio goes here. Keep it concise — the project README can host longer write-ups.</p>
			</section>

			<section style={{ marginBottom: 20 }}>
				<h2 style={{ fontSize: '1.25rem', marginBottom: 8 }}>Experience</h2>
				<ul style={{ color: '#a1a1a6' }}>
					<li>Role / Company — dates</li>
					<li>Role / Company — dates</li>
				</ul>
			</section>
		</main>
	);
}
