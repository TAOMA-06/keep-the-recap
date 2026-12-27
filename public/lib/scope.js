// Scope hints can narrow or pause a read. Only the permission dialog can
// authorize a visit. These are English shortcuts for this three-site demo.
export function requestedScope(question) {
  const text = question.replaceAll('’', "'").toLowerCase();
  if (
    /\b(exclude|except|skip|avoid|without|revoke|stop|never|neither|nor|not|don't|dont|no|withhold|cancel)\b/.test(
      text,
    )
  )
    return { choose: true };

  const school = /\b(northbank|courses?|college|students?|apply|school|enrol\w*|admissions?)\b/.test(
    text,
  );
  const press = /\b(inkline|press|sponsor\w*|brands?|logos?)\b/.test(text);
  const journal = /\b(weekend|journal|recaps?|event|gallery)\b/.test(text);
  const promotions = !school && !press && /\b(ads?|advert\w*|promotion\w*)\b/.test(text);
  const everySite =
    /\b(all three|all (the )?(sites|publishers|pages|placements)|three (sites|publishers|pages|placements))\b/.test(
      text,
    );
  const sites = {
    main: everySite || journal,
    school: everySite || school || promotions,
    press: everySite || press || promotions,
  };
  if (
    /\b(only|just)\b/.test(text) &&
    (!Object.values(sites).some(Boolean) || (everySite && (school || press || journal)))
  ) {
    return { choose: true };
  }
  return { sites: Object.values(sites).some(Boolean) ? sites : null };
}
