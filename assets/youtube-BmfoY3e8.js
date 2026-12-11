function t(e){const o=[e.title,e.book,e.subject,e.grade,"شرح"].filter(Boolean).join(" ");return`https://www.youtube.com/results?search_query=${encodeURIComponent(o.trim())}`}export{t as l};
