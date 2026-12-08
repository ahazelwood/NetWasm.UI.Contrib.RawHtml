// The tests swap RawHtmlHost.Current, and NwUi.Testing allows one TestRenderer at a time.
[assembly: Xunit.CollectionBehavior(DisableTestParallelization = true)]
