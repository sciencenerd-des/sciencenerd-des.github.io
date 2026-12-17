// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "supply-chain.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"market", type text}, {"mode", type text}, {"department", type text}, {"year", type text}, {"lines", type number}, {"late", type number}, {"actual", type number}, {"slip", type number}}, "en-US")
in
    Typed
