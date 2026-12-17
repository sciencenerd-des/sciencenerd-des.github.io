// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "cfpb-complaints.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"year", type text}, {"product", type text}, {"channel", type text}, {"issue", type text}, {"complaints", type number}, {"late", type number}, {"relief", type number}}, "en-US")
in
    Typed
