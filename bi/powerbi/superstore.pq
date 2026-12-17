// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "superstore.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"year", type text}, {"region", type text}, {"category", type text}, {"subcategory", type text}, {"band", type text}, {"lines", type number}, {"sales", type number}, {"profit", type number}, {"quantity", type number}}, "en-US")
in
    Typed
